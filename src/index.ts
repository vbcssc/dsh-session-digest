/**
 * Host half of the side digest: one authenticated Fetch route that reads a
 * Session's derived conversation, asks the model for a compaction-style
 * summary, and streams the text back without touching the Session.
 *
 * The digest is a read-only side view. It appends no session event, requests no
 * turn, and never enters the conversation's model history, so running it
 * changes neither the transcript nor the next request.
 * @module dsh-session-digest
 */

declare module '@deepseek-ai/dsh-llm/types' {
  interface LlmRequestPurposeMap {
    'session-digest': true
  }
}

import Schema from '@deepseek-ai/schemastery'
import type { Context } from '@deepseek-ai/cordis'
import type { ContentBlock, RequestMessage } from '@deepseek-ai/dsh-llm'
import type { Session, SessionId } from '@deepseek-ai/dsh-session'
import { finishOutcome } from './finish.ts'
import { normalizeLimits } from './settings.ts'
import type { DigestLimits } from './settings.ts'

/** Absolute path of the digest route below the shared `/api` channel. */
export const DIGEST_ROUTE = '/api/session-digest/stream'

/** Default input ceiling in characters, measured on the rendered transcript. */
const DEFAULT_MAX_INPUT_CHARS = 48_000
/**
 * Default output-token cap for one digest request.
 *
 * A reasoning model spends this budget on its reasoning before it writes any
 * answer, and the provider bills both against the same cap. A cap sized for the
 * answer alone ends the stream at `finish: 'length'` with no text at all, which
 * the reader cannot tell from an empty conversation.
 */
const DEFAULT_MAX_OUTPUT_TOKENS = 8_000
/** Default end-to-end deadline for one digest request. */
const DEFAULT_TIMEOUT_MS = 90_000
/** Characters kept per tool output inside the rendered transcript. */
const TOOL_OUTPUT_CHARS = 240
/**
 * Share of the input ceiling reserved for tool traffic.
 *
 * A coding Session ends on tool results, so pure recency would fill the ceiling
 * with command output and drop the exchange the reader asked about. The
 * remainder is what the conversation itself may occupy.
 */
const TOOL_BUDGET_SHARE = 0.4
/** Hard ceiling on streamed summary characters, so a runaway reply stays bounded. */
const MAX_SUMMARY_CHARS = 24_000

/** Default instruction; a deployment may replace it through `systemPrompt`. */
const DEFAULT_SYSTEM_PROMPT = [
  'You condense an agent conversation for a reader who is still inside it.',
  'Report what the conversation is about, what has been decided or produced,',
  'what remains open, and the next concrete step.',
  'Use compact Markdown headings and bullets, write in the language most of the',
  'conversation uses, and never invent facts that the transcript does not contain.',
].join(' ')

/** Deployment controls for the digest route. */
export interface Config {
  /** Character ceiling for the rendered transcript; older messages are elided first. */
  maxInputChars: number
  /** Output-token cap for one digest request. */
  maxOutputTokens: number
  /** End-to-end deadline for one digest request, in milliseconds. */
  timeoutMs: number
  /** Explicit provider route; supply together with `model`, or omit both. */
  provider?: string
  /** Explicit model id; supply together with `provider`, or omit both. */
  model?: string
  /** Replacement system instruction for the digest request. */
  systemPrompt?: string
}

/** Loader schema for {@link Config}; every field carries its deployment default. */
export const Config: Schema<Config> = Schema.object({
  maxInputChars: Schema.number().step(1).min(1_000).default(DEFAULT_MAX_INPUT_CHARS),
  maxOutputTokens: Schema.number().step(1).min(64).default(DEFAULT_MAX_OUTPUT_TOKENS),
  timeoutMs: Schema.number().step(1).min(1_000).default(DEFAULT_TIMEOUT_MS),
  provider: Schema.string(),
  model: Schema.string(),
  systemPrompt: Schema.string(),
})

/** Services the route reads. */
export const inject = ['sessions', 'llm']

/** One text block's contribution to the rendered transcript. */
function blockText(block: ContentBlock): string {
  switch (block.type) {
    case 'text':
      return block.text
    case 'tool-call':
      return `[tool ${block.name}]`
    case 'reasoning':
      // Reasoning stays out of the digest: it is the model's draft, not the record.
      return ''
    default:
      // Merge-extensible blocks stay opaque; a digest needs no adapter detail.
      return ''
  }
}

/** Render one message as one transcript line, truncating tool output. */
function messageLine(role: string, text: string, isToolOutput: boolean): string {
  const body = isToolOutput && text.length > TOOL_OUTPUT_CHARS
    ? `${text.slice(0, TOOL_OUTPUT_CHARS)}…`
    : text
  return `### ${role}\n${body}\n`
}

/**
 * Render a conversation into the compact transcript the digest model reads.
 *
 * Recency wins among the messages of one kind: when the rendered text exceeds
 * `maxInputChars`, the oldest of that kind are dropped and the elision is stated
 * in the result, so the reader can tell a partial summary from a complete one.
 *
 * Tool traffic gets a share of the ceiling, never all of it. A coding Session
 * ends on tool results — file reads, command output — so spending the ceiling in
 * pure recency order would fill it with that output and drop the exchange the
 * reader asked about, leaving the model to describe nothing but command logs.
 * @param messages - derived conversation messages, in log order.
 * @param maxInputChars - character ceiling for the rendered transcript.
 * @returns the transcript and how many leading messages were elided.
 */
export function renderTranscript(
  messages: readonly RequestMessage[],
  maxInputChars: number,
): { text: string; elided: number } {
  const parts: { line: string; tool: boolean }[] = []
  for (const message of messages) {
    if (message.role === 'system' || message.role === 'developer') continue
    const text = message.content.map(blockText).filter(part => part.trim() !== '').join('\n')
    if (text === '') continue
    parts.push({ line: messageLine(message.role, text, message.role === 'tool'), tool: message.role === 'tool' })
  }
  // Fill the dialog share from the newest dialog messages, then the tool share
  // from the newest tool results: command output cannot crowd out the exchange.
  // A Session with no tool output reserves nothing, so it keeps the plain
  // recency behavior of a chat.
  const hasToolParts = parts.some(part => part.tool)
  const toolBudget = hasToolParts ? Math.floor(maxInputChars * TOOL_BUDGET_SHARE) : 0
  const kept = new Set<number>()
  let spent = 0
  let keptDialog = 0
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const part = parts[index]
    if (part === undefined || part.tool) continue
    // The newest message is kept even when it alone exceeds the ceiling: a
    // digest always has something to read.
    if (keptDialog > 0 && spent + part.line.length > maxInputChars - toolBudget) continue
    kept.add(index)
    spent += part.line.length
    keptDialog += 1
  }
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const part = parts[index]
    if (part === undefined || !part.tool || kept.has(index)) continue
    if (spent + part.line.length > maxInputChars) continue
    kept.add(index)
    spent += part.line.length
  }
  const keptParts = parts.filter((_, index) => kept.has(index))
  if (keptParts.length === 0) return { text: '', elided: 0 }
  const elided = parts.findIndex((_, index) => kept.has(index))
  const header = elided === 0
    ? 'Complete transcript follows.\n\n'
    : `The oldest ${elided} message(s) were elided to fit the input budget; the transcript below starts mid-conversation.\n\n`
  return { text: header + keptParts.map(part => part.line).join(''), elided }
}

/** Resolve the provider/model route for one digest request. */
/**
 * Resolve the provider/model route for one digest request.
 *
 * Order mirrors the official summarizer: an explicit deployment choice, the
 * route this conversation already requested, the route its Agent is configured
 * with, then the first provider that actually advertises a model. A provider
 * with an empty model list is skipped rather than returned — selecting it makes
 * the request fail with `model_not_found` even though another route works.
 * @param ctx - Host context providing the model registry.
 * @param config - resolved deployment controls.
 * @param session - the Session being summarized.
 * @returns the route to request.
 * @throws when no provider advertises a usable model.
 */
async function resolveRoute(
  ctx: Context,
  config: Config,
  session: Session,
): Promise<{ provider: string; model: string }> {
  if (config.provider !== undefined && config.model !== undefined) {
    return { provider: config.provider, model: config.model }
  }
  const logged = session.requestHeader()?.config
  if (logged !== undefined) return { provider: logged.provider, model: logged.model }
  const agentHost = ctx.get('agents') as { get(id: SessionId): { options: { provider?: string; model?: string } } | undefined } | undefined
  const configured = agentHost?.get(session.id)?.options
  if (configured?.provider !== undefined && configured.model !== undefined) {
    return { provider: configured.provider, model: configured.model }
  }
  for (const provider of ctx.llm.listProviders()) {
    const models = await ctx.llm.listModels(provider.id)
    const model = models[0]
    if (model !== undefined) return { provider: provider.id, model: model.id }
  }
  throw new Error('no model provider advertises a model; set the digest provider and model in the plugin config')
}

/** One JSON request body from the browser. */
interface DigestRequest {
  readonly sessionId?: unknown
  /**
   * Limits the reader adjusted in the panel.
   *
   * They travel with each request rather than living behind their own route: the
   * panel owns them, and a digest must run with what the panel displays even on
   * a Host whose stored preferences cannot be read.
   */
  readonly limits?: unknown
}

/** Read the limits a request carried, falling back to the deployment defaults. */
function requestedLimits(body: DigestRequest, config: Config): DigestLimits {
  const raw = body.limits
  if (typeof raw !== 'object' || raw === null) return defaultLimits(config)
  const fields = raw as Partial<Record<keyof DigestLimits, unknown>>
  const pick = (key: keyof DigestLimits): number => {
    const value = fields[key]
    return typeof value === 'number' ? value : defaultLimits(config)[key]
  }
  return normalizeLimits({
    maxInputChars: pick('maxInputChars'),
    maxOutputTokens: pick('maxOutputTokens'),
    timeoutMs: pick('timeoutMs'),
  })
}

/** Answer one digest request as a streamed plain-text response. */
/**
 * Answer one digest request.
 *
 * The model runs off-stage: no `sessionId` reaches {@link Context}'s model call,
 * so nothing is appended to the Session log and the running turn is untouched.
 * @param ctx - Host context providing Sessions and the model seam.
 * @param config - resolved deployment controls.
 * @param request - the browser's JSON request.
 * @returns the streamed summary, or a JSON error before streaming starts.
 */
export async function handleDigest(
  ctx: Context,
  config: Config,
  request: Request,
): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as DigestRequest
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : ''
  if (sessionId === '') {
    return Response.json({ ok: false, error: 'sessionId is required' }, { status: 400 })
  }
  const session = ctx.sessions.get(sessionId as SessionId)
  if (session === undefined) {
    return Response.json({ ok: false, error: 'this session is not loaded on the Host' }, { status: 404 })
  }
  // The reader's adjusted limits win over the deployment defaults: the panel
  // shows these three numbers, so a digest must run with what the panel shows.
  const limits = requestedLimits(body, config)
  const transcript = renderTranscript(session.deriveMessages(), limits.maxInputChars)
  if (transcript.text.trim() === '') {
    return Response.json({ ok: false, error: 'this session has no conversation to sum up yet' }, { status: 409 })
  }
  let route: { provider: string; model: string }
  try {
    route = await resolveRoute(ctx, config, session)
  } catch (error) {
    return Response.json({ ok: false, error: messageOf(error) }, { status: 409 })
  }
  const deadline = AbortSignal.any([request.signal, AbortSignal.timeout(limits.timeoutMs)])
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let emitted = 0
      let failure = ''
      let truncated = ''
      try {
        for await (const chunk of ctx.llm.stream({
          provider: route.provider,
          model: route.model,
          system: config.systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: [{ type: 'text', text: transcript.text }] }],
          maxTokens: limits.maxOutputTokens,
          purpose: 'session-digest',
          signal: deadline,
        })) {
          // A provider failure or an exhausted budget finishes the stream instead
          // of throwing, so the reason has to be read off the terminal chunk or
          // it reaches the reader as a summary with no explanation.
          if (chunk.type === 'finish') {
            const outcome = finishOutcome(chunk, emitted, route.provider, route.model)
            failure = outcome.failure ?? ''
            truncated = outcome.truncated ?? ''
          }
          if (chunk.type !== 'text-delta') continue
          if (emitted >= MAX_SUMMARY_CHARS) {
            truncated = truncated === '' ? 'the summary reached this plugin\'s own length ceiling' : truncated
            break
          }
          const room = MAX_SUMMARY_CHARS - emitted
          const text = chunk.text.length > room ? chunk.text.slice(0, room) : chunk.text
          emitted += text.length
          controller.enqueue(encoder.encode(text))
        }
      } catch (error) {
        failure = failure === '' ? messageOf(error) : failure
      } finally {
        if (failure !== '') controller.enqueue(encoder.encode(`\n\n[digest failed: ${failure}]`))
        else if (truncated !== '') controller.enqueue(encoder.encode(`\n\n[digest truncated: ${truncated}]`))
        else if (emitted === 0) {
          controller.enqueue(encoder.encode(`\n\n[the model returned no text for ${route.provider}/${route.model}]`))
        }
        controller.close()
      }
    },
  })
  return new Response(stream, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-digest-elided': String(transcript.elided),
    },
  })
}

/** Read one unknown thrown value as a message. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The deployment's own limits, used until the reader adjusts them. */
function defaultLimits(config: Config): DigestLimits {
  return {
    maxInputChars: config.maxInputChars,
    maxOutputTokens: config.maxOutputTokens,
    timeoutMs: config.timeoutMs,
  }
}

/**
 * Host plugin body: contribute the digest route for the Session's lifetime.
 *
 * The route needs only the connection seam. The reader's limits arrive in each
 * request body rather than through a route of their own, so the pane works on a
 * Host that never loaded a storage backend.
 * @param ctx - the Host root context.
 * @param config - resolved deployment controls.
 */
export function apply(ctx: Context, config: Config): void {
  ctx.inject(['connection'], (connectionCtx) => {
    connectionCtx.effect(() => connectionCtx.connection.fetch.register({
      path: DIGEST_ROUTE,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => handleDigest(connectionCtx, config, request),
    }), 'session-digest: digest route')
  })
}
