/**
 * The browser side of the digest route: open one streamed request and hand
 * decoded text to a sink as it arrives.
 *
 * The route path resolves against `document.baseURI` rather than a root
 * absolute path, because the Web UI is served from a sub-path when it sits
 * behind a reverse proxy.
 */

import { DEFAULT_LIMITS, normalizeLimits } from '../settings.ts'
import type { DigestLimits } from '../settings.ts'

/** Copy keys the request layer needs from the panel's dictionary. */
export interface DigestRequestText {
  /** Shown when the Host refuses the request and names no reason. */
  readonly failed: string
}

/** One digest attempt's outcome, in the order the panel renders them. */
export interface DigestOutcome {
  /** Whether the Host reported elided history through its response headers. */
  readonly elided: boolean
  /**
   * Why the summary is incomplete while still worth reading, or `undefined`.
   *
   * A summary cut off at the output budget keeps its text: it is a shorter
   * digest, not a failed one. This is reported separately from {@link error} so
   * the panel can say which happened.
   */
  readonly truncated: string | undefined
  /** Final error text, or `undefined` when the stream completed. */
  readonly error: string | undefined
}

/**
 * Resolve the digest route URL against the current document base.
 * @param base - document base URI; tests pass one explicitly.
 * @returns absolute URL of the digest route.
 */
export function digestUrl(base?: string): string {
  const root = base ?? (typeof document === 'undefined' ? '' : document.baseURI)
  if (root === '') return '/api/session-digest/stream'
  try {
    const url = new URL(root)
    if (!url.pathname.endsWith('/')) url.pathname += '/'
    return new URL('api/session-digest/stream', url).href
  } catch {
    return '/api/session-digest/stream'
  }
}

/** Read a JSON error body's message, falling back to the caller's copy. */
async function responseError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => undefined) as { error?: unknown } | undefined
  return typeof body?.error === 'string' && body.error !== '' ? body.error : fallback
}

/**
 * Run one digest request, emitting text into `sink` as the Host streams it.
 *
 * Cancellation is caller-owned: aborting `signal` stops both the transfer and
 * the Host request, and the returned outcome then reports no error because the
 * reader withdrew rather than failed.
 * @param sessionId - Session to summarize.
 * @param sink - receives each decoded text fragment.
 * @param signal - cancellation for this attempt.
 * @param text - localized copy for a failure the Host does not explain.
 * @returns whether history was elided and the terminal error, if any.
 */
export async function streamDigest(
  sessionId: string,
  sink: (text: string) => void,
  signal: AbortSignal,
  text: DigestRequestText,
  limits: DigestLimits,
): Promise<DigestOutcome> {
  let response: Response
  try {
    response = await fetch(digestUrl(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // The limits travel with the request: the Host spends them on this digest
      // and stores nothing, so the panel works on every Host regardless of what
      // it has loaded for preferences.
      body: JSON.stringify({ sessionId, limits }),
      signal,
    })
  } catch (error) {
    return { elided: false, truncated: undefined, error: signal.aborted ? undefined : errorText(error) }
  }
  if (!response.ok) {
    return { elided: false, truncated: undefined, error: await responseError(response, text.failed) }
  }
  const elided = response.headers.get('x-digest-elided') !== '0'
  const reader = response.body?.getReader()
  if (reader === undefined) {
    return { elided, truncated: undefined, error: text.failed }
  }
  const decoder = new TextDecoder()
  let collected = ''
  let error: string | undefined
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      const fragment = decoder.decode(value, { stream: true })
      collected += fragment
      sink(fragment)
    }
    const tail = decoder.decode()
    if (tail !== '') { collected += tail; sink(tail) }
  } catch (caught) {
    if (!signal.aborted) error = errorText(caught)
  } finally {
    reader.releaseLock()
  }
  // The Host streams its failure or truncation into the body when something goes
  // wrong mid-flight, so the terminal marker — not the HTTP status — decides it.
  return {
    elided,
    truncated: error === undefined ? streamed('digest truncated', collected) : undefined,
    error: error ?? streamed('digest failed', collected),
  }
}

/** Read one of the Host's terminal markers out of a completed body. */
function streamed(kind: 'digest failed' | 'digest truncated', body: string): string | undefined {
  const marker = new RegExp(`\\[${kind}: ([\\s\\S]*?)\\]\\s*$`).exec(body)
  return marker?.[1]
}

/** Read one unknown thrown value as a message. */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Where the panel keeps the limits the reader adjusts. */
export const LIMITS_STORAGE_KEY = 'dsh.session-digest.limits'

/**
 * Read the limits this browser keeps.
 *
 * Stored here rather than on the Host: the panel is the only reader of these
 * values and it sends them with every digest, so a Host-side store would buy a
 * second route and a restart to become visible.
 * @param storage - localStorage face; defaults to the page's, absent in tests.
 * @returns the stored limits, or the defaults when nothing was saved yet.
 */
export function loadLimits(storage?: Pick<Storage, 'getItem'>): DigestLimits {
  const face = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  if (face === undefined) return DEFAULT_LIMITS
  try {
    const raw = face.getItem(LIMITS_STORAGE_KEY)
    if (raw === null || raw === '') return DEFAULT_LIMITS
    return normalizeLimits(JSON.parse(raw) as Partial<DigestLimits>)
  } catch {
    // A denied or corrupt entry costs the saved values, not the panel.
    return DEFAULT_LIMITS
  }
}

/**
 * Persist the limits the reader typed.
 * @param limits - the values to keep; they are normalized before they are stored.
 * @param storage - localStorage face; defaults to the page's, absent in tests.
 * @returns the limits now in effect, so the panel can show what it will run with.
 */
export function saveLimits(limits: DigestLimits, storage?: Pick<Storage, 'setItem'>): DigestLimits {
  const next = normalizeLimits(limits)
  const face = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  if (face === undefined) return next
  try {
    face.setItem(LIMITS_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // A denied write still leaves the panel consistent with the values it spent.
  }
  return next
}
