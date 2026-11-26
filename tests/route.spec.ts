/**
 * The route's end-to-end behavior with a stubbed model seam: what reaches the
 * reader, and what never reaches the Session log.
 *
 * The off-stage guarantee is the reason this plugin exists, so it is asserted
 * here rather than assumed: the model call must arrive without a `sessionId`,
 * which is what keeps the request out of the Session history.
 */
import { describe, expect, it } from 'vitest'
import { handleDigest, renderTranscript } from '../src/index.ts'

/** One captured `llm.stream` call. */
interface Captured {
  readonly sessionId?: unknown
  readonly purpose?: unknown
  readonly messages: readonly { role: string; content: readonly { type: string; text: string }[] }[]
}

/**
 * Build a Host context whose model seam yields the given chunks.
 * @param chunks - the stream the fake provider produces.
 * @param messages - conversation the fake Session reports.
 * @returns the context plus the list of captured model calls.
 */
function harness(chunks: readonly unknown[], messages: readonly unknown[] = [user('请帮我看看这个目录能不能删')]) {
  const calls: Captured[] = []
  const ctx = {
    sessions: {
      get: () => ({ id: 'session-1', deriveMessages: () => messages, requestHeader: () => undefined }),
    },
    get: () => undefined,
    llm: {
      listProviders: () => [{ id: 'fake', name: 'Fake' }],
      listModels: async () => [{ id: 'fake-model', name: 'Fake' }],
      stream: (options: Captured) => {
        calls.push(options)
        return (async function* () { for (const chunk of chunks) yield chunk })()
      },
    },
  }
  return { ctx, calls }
}

/** One user message as the Session would derive it. */
function user(text: string) {
  return { role: 'user', content: [{ type: 'text', text }] }
}

/** The config the route needs; only the defaults matter here. */
const CONFIG = {
  maxInputChars: 48_000,
  maxOutputTokens: 8_000,
  timeoutMs: 5_000,
  systemPrompt: undefined,
  provider: undefined,
  model: undefined,
} as never

/** Read a whole response body as text. */
async function body(response: Response): Promise<string> {
  return await response.text()
}

/** POST one digest request. */
function post(sessionId: string | undefined, limits?: Record<string, unknown>): Request {
  const payload: Record<string, unknown> = sessionId === undefined ? {} : { sessionId }
  if (limits !== undefined) payload.limits = limits
  return new Request('http://host/api/session-digest/stream', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

describe('handleDigest', () => {
  it('streams the model text to the reader', async () => {
    const { ctx } = harness([
      { type: 'text-delta', index: 0, text: '## 摘要\n' },
      { type: 'text-delta', index: 0, text: '- 可以删' },
      { type: 'finish', reason: { kind: 'stop' } },
    ])
    const response = await handleDigest(ctx as never, CONFIG, post('session-1'))
    expect(response.status).toBe(200)
    expect(await body(response)).toBe('## 摘要\n- 可以删')
  })

  it('never passes a sessionId, so the digest stays out of the Session log', async () => {
    const { ctx, calls } = harness([
      { type: 'text-delta', index: 0, text: 'ok' },
      { type: 'finish', reason: { kind: 'stop' } },
    ])
    await body(await handleDigest(ctx as never, CONFIG, post('session-1')))
    expect(calls).toHaveLength(1)
    expect(calls[0]?.sessionId).toBeUndefined()
    expect(calls[0]?.purpose).toBe('session-digest')
  })

  it('sends the rendered transcript as the only user message', async () => {
    const messages = [user('第一句'), user('第二句')]
    const { ctx, calls } = harness([{ type: 'finish', reason: { kind: 'stop' } }], messages)
    await body(await handleDigest(ctx as never, CONFIG, post('session-1')))
    const sent = calls[0]?.messages ?? []
    expect(sent).toHaveLength(1)
    expect(sent[0]?.content[0]?.text).toBe(renderTranscript(messages as never, 48_000).text)
  })

  it('reports a provider failure instead of an empty summary', async () => {
    const { ctx } = harness([
      { type: 'finish', reason: { kind: 'error', failure: { message: '503: down', code: 'SERVER' } } },
    ])
    const text = await body(await handleDigest(ctx as never, CONFIG, post('session-1')))
    expect(text).toContain('[digest failed: 503: down (SERVER)]')
  })

  it('names an exhausted reasoning budget instead of an empty summary', async () => {
    const { ctx } = harness([{ type: 'finish', reason: { kind: 'max-tokens' } }])
    const text = await body(await handleDigest(ctx as never, CONFIG, post('session-1')))
    expect(text).toContain('output budget')
  })

  it('rejects a request with no sessionId', async () => {
    const { ctx } = harness([])
    const response = await handleDigest(ctx as never, CONFIG, post(undefined))
    expect(response.status).toBe(400)
  })

  it('reports an unloaded Session as not found', async () => {
    const ctx = { sessions: { get: () => undefined }, get: () => undefined, llm: {} }
    const response = await handleDigest(ctx as never, CONFIG, post('session-9'))
    expect(response.status).toBe(404)
  })

  it('refuses to summarize an empty conversation', async () => {
    const { ctx } = harness([], [])
    const response = await handleDigest(ctx as never, CONFIG, post('session-1'))
    expect(response.status).toBe(409)
    expect(await body(response)).toContain('no conversation')
  })

  it('runs with the limits the panel sent, not the deployment defaults', async () => {
    // The page displays these three numbers and lets the reader edit them, so a
    // digest that ignored them would spend a budget the reader never chose.
    const { ctx, calls } = harness([{ type: 'finish', reason: { kind: 'stop' } }])
    const request = post('session-1', { maxInputChars: 48_000, maxOutputTokens: 3_210, timeoutMs: 42_000 })
    await body(await handleDigest(ctx as never, CONFIG, request))
    expect(calls[0]).toMatchObject({ maxTokens: 3_210 })
  })

  it('ignores a limits field that is not an object', async () => {
    // The body is a wire boundary, so a malformed field must fall back rather
    // than reach a model request as NaN.
    const { ctx, calls } = harness([{ type: 'finish', reason: { kind: 'stop' } }])
    const request = new Request('http://host/api/session-digest/stream', {
      method: 'POST',
      body: JSON.stringify({ sessionId: 'session-1', limits: 'nonsense' }),
    })
    await body(await handleDigest(ctx as never, CONFIG, request))
    expect(calls[0]).toMatchObject({ maxTokens: 8_000 })
  })

  it('clamps a limits field below its floor', async () => {
    const { ctx, calls } = harness([{ type: 'finish', reason: { kind: 'stop' } }])
    const request = post('session-1', { maxInputChars: 5, maxOutputTokens: 1, timeoutMs: 7 })
    await body(await handleDigest(ctx as never, CONFIG, request))
    expect(calls[0]).toMatchObject({ maxTokens: 64 })
  })
})
