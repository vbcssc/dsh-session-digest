/**
 * The digest route resolves against the document base, so a shell served from a
 * sub-path must still reach it. These cases pin the URL and the stream reader,
 * which are the two places a wrong assumption fails silently in the browser.
 */
import { describe, expect, it, vi } from 'vitest'
import { digestUrl, streamDigest } from '../src/client/request.ts'

const FAILED = 'failed'

describe('digestUrl', () => {
  it('resolves below a sub-path base', () => {
    expect(digestUrl('http://host:3080/harness/')).toBe('http://host:3080/harness/api/session-digest/stream')
  })

  it('adds the trailing slash a bare origin omits', () => {
    expect(digestUrl('http://host:3080')).toBe('http://host:3080/api/session-digest/stream')
  })

  it('falls back to a root-absolute path for an unparsable base', () => {
    expect(digestUrl('not a url')).toBe('/api/session-digest/stream')
  })
})

/** Build a response whose body streams the given fragments. */
function streamedResponse(fragments: string[], elided = '0'): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const fragment of fragments) controller.enqueue(encoder.encode(fragment))
      controller.close()
    },
  })
  return new Response(body, { headers: { 'x-digest-elided': elided } })
}

describe('streamDigest', () => {
  it('hands every fragment to the sink and reports completion', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse(['Hel', 'lo'])))
    const seen: string[] = []
    const outcome = await streamDigest('s1', text => seen.push(text), new AbortController().signal, { failed: FAILED })
    expect(seen.join('')).toBe('Hello')
    expect(outcome).toEqual({ elided: false, error: undefined })
    vi.unstubAllGlobals()
  })

  it('reports the Host elision flag from the response header', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse(['x'], '3')))
    const outcome = await streamDigest('s1', () => {}, new AbortController().signal, { failed: FAILED })
    expect(outcome.elided).toBe(true)
    vi.unstubAllGlobals()
  })

  it('surfaces the Host error message when the request is refused', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(
      { ok: false, error: 'this session has no conversation to sum up yet' },
      { status: 409 },
    )))
    const outcome = await streamDigest('s1', () => {}, new AbortController().signal, { failed: FAILED })
    expect(outcome.error).toBe('this session has no conversation to sum up yet')
    vi.unstubAllGlobals()
  })

  it('falls back to localized copy when the refusal names no reason', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })))
    const outcome = await streamDigest('s1', () => {}, new AbortController().signal, { failed: FAILED })
    expect(outcome.error).toBe(FAILED)
    vi.unstubAllGlobals()
  })

  it('reports no error when the reader withdrew', async () => {
    const controller = new AbortController()
    vi.stubGlobal('fetch', vi.fn(async () => {
      controller.abort()
      throw new DOMException('aborted', 'AbortError')
    }))
    const outcome = await streamDigest('s1', () => {}, controller.signal, { failed: FAILED })
    expect(outcome.error).toBeUndefined()
    vi.unstubAllGlobals()
  })
})

describe('provider failures', () => {
  it('reports a failure the Host streamed into the body', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse([
      '\n\n[digest failed: 503: Service temporarily unavailable (SERVER)]',
    ])))
    const outcome = await streamDigest('s1', () => {}, new AbortController().signal, { failed: FAILED })
    expect(outcome.error).toContain('503')
    expect(outcome.error).toContain('SERVER')
    vi.unstubAllGlobals()
  })

  it('keeps a normal summary free of error text', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse(['## 摘要\n- 一切正常'])))
    const outcome = await streamDigest('s1', () => {}, new AbortController().signal, { failed: FAILED })
    expect(outcome.error).toBeUndefined()
    expect(outcome.truncated).toBeUndefined()
    vi.unstubAllGlobals()
  })

  it('reports a cut-off summary as truncated, not as a failure', async () => {
    // The panel must keep the text and still tell the reader it is incomplete;
    // reporting this as an error would discard a usable digest.
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse([
      '## 主题\n- 在 V6-2419 TinyUSB',
      '\n\n[digest truncated: the summary was cut off at the output budget (p/m); raise maxOutputTokens for a complete one]',
    ])))
    const outcome = await streamDigest('s1', () => {}, new AbortController().signal, { failed: FAILED })
    expect(outcome.error).toBeUndefined()
    expect(outcome.truncated).toContain('cut off')
    vi.unstubAllGlobals()
  })
})
