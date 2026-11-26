// @vitest-environment jsdom
/**
 * The Sidebar page keeps the same two behaviors the composer version had:
 * requesting a digest is an explicit act, and a finished digest can be copied.
 * It adds one of its own — switching Session must not carry the previous
 * conversation's summary across.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { MarkdownLabels } from '@deepseek-ai/dsh-client-ui-primitives'
import { SessionDigestPage } from '../src/client/SessionDigestPage.tsx'
import { zh } from '../src/client/locales.ts'
import type { SessionDigestKey } from '../src/client/locales.ts'

const labels: MarkdownLabels = { code: { copyLabel: 'copy', copiedLabel: 'copied' }, footnotes: 'notes' }
const t = (key: SessionDigestKey): string => zh[key]

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/**
 * Render the page, keeping "no Session" distinct from the default Session.
 * @param options.sessionId - Session to drive; omit for the default Session.
 * @param options.noSession - render with no Session at all.
 * @returns the testing-library render result.
 */
function mount(options: { sessionId?: string; noSession?: boolean } = {}) {
  const sessionId = options.noSession === true ? undefined : options.sessionId ?? 'session-1'
  return render(<SessionDigestPage sessionId={sessionId} t={t} markdownLabels={labels} />)
}

/** A response whose body streams the given fragments. */
function streamedResponse(fragments: string[]): Response {
  const encoder = new TextEncoder()
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      for (const fragment of fragments) controller.enqueue(encoder.encode(fragment))
      controller.close()
    },
  }), { headers: { 'x-digest-elided': '0' } })
}

/** How many of the recorded calls addressed the digest route itself. */
function digestCalls(spy: { mock: { calls: unknown[][] } }): number {
  return spy.mock.calls.filter((call) => {
    const [target] = call
    return typeof target === 'string' ? target.endsWith('/session-digest/stream') : false
  }).length
}

describe('SessionDigestPage', () => {
  it('opens idle and starts no digest until Start is pressed', async () => {
    const fetchSpy = vi.fn(async () => streamedResponse(['x']))
    vi.stubGlobal('fetch', fetchSpy)
    mount()

    expect(screen.getByText(zh['panel.idle'])).toBeTruthy()
    // Opening the tab may read the saved limits — that is three numbers, not a
    // model call. What must not happen is a digest request.
    expect(digestCalls(fetchSpy)).toBe(0)

    fireEvent.click(screen.getByRole('button', { name: zh['panel.start'] }))

    await waitFor(() => expect(digestCalls(fetchSpy)).toBe(1))
  })

  it('streams the summary into the page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse(['summary ', 'text'])))
    mount()

    fireEvent.click(screen.getByRole('button', { name: zh['panel.start'] }))
    expect(await screen.findByText('summary text')).toBeTruthy()
  })

  it('offers copy only once a digest completed', async () => {
    const writeText = vi.fn(async () => undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse(['copyable summary'])))
    mount()

    expect(screen.queryByRole('button', { name: zh['panel.copy'] })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: zh['panel.start'] }))
    const copy = await screen.findByRole('button', { name: zh['panel.copy'] })

    fireEvent.click(copy)
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('copyable summary'))
    expect(await screen.findByRole('button', { name: zh['panel.copied'] })).toBeTruthy()
  })

  it('states that a conversation must be open when it has no Session', () => {
    vi.stubGlobal('fetch', vi.fn())
    mount({ noSession: true })
    expect(screen.getByText(zh['panel.noSession'])).toBeTruthy()
    expect(screen.getByRole('button', { name: zh['panel.start'] })).toHaveProperty('disabled', true)
  })

  it('drops the previous summary when the Session changes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamedResponse(['first summary'])))
    const view = mount({ sessionId: 'session-1' })

    fireEvent.click(screen.getByRole('button', { name: zh['panel.start'] }))
    expect(await screen.findByText('first summary')).toBeTruthy()

    view.rerender(<SessionDigestPage sessionId="session-2" t={t} markdownLabels={labels} />)
    await waitFor(() => expect(screen.queryByText('first summary')).toBeNull())
    expect(screen.getByText(zh['panel.idle'])).toBeTruthy()
  })
})
