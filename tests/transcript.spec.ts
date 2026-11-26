/**
 * The transcript renderer decides what the digest model reads, so its budget
 * behavior is the one thing worth pinning: newest messages survive, the elision
 * count is honest, and dropped block kinds never leak into the text.
 */
import { describe, expect, it } from 'vitest'
import type { RequestMessage } from '@deepseek-ai/dsh-llm'
import { renderTranscript } from '../src/index.ts'

/** Build one text message for the renderer. */
function message(role: 'user' | 'assistant' | 'tool', text: string): RequestMessage {
  return { role, content: [{ type: 'text', text }] } as RequestMessage
}

describe('renderTranscript', () => {
  it('keeps messages in log order and states that nothing was elided', () => {
    const { text, elided } = renderTranscript(
      [message('user', 'first'), message('assistant', 'second')],
      10_000,
    )
    expect(elided).toBe(0)
    expect(text).toContain('Complete transcript')
    expect(text.indexOf('first')).toBeLessThan(text.indexOf('second'))
  })

  it('drops the oldest messages first when the budget is exceeded', () => {
    const messages = [
      message('user', 'OLDEST'.repeat(50)),
      message('assistant', 'MIDDLE'.repeat(50)),
      message('user', 'NEWEST'.repeat(50)),
    ]
    // Each rendered line is ~310 characters, so 700 fits two and elides the rest.
    const { text, elided } = renderTranscript(messages, 700)
    expect(elided).toBe(1)
    expect(text).not.toContain('OLDEST')
    expect(text).toContain('NEWEST')
    expect(text).toContain('elided')
  })

  it('keeps one message even when a single message exceeds the budget', () => {
    const { text, elided } = renderTranscript([message('user', 'x'.repeat(5_000))], 100)
    expect(elided).toBe(0)
    expect(text.length).toBeGreaterThan(100)
  })

  it('skips system and developer messages', () => {
    const messages = [
      { role: 'system', content: [{ type: 'text', text: 'SYSTEM-SECRET' }] },
      { role: 'developer', content: [{ type: 'text', text: 'DEVELOPER-SECRET' }] },
      message('user', 'visible'),
    ] as RequestMessage[]
    const { text } = renderTranscript(messages, 10_000)
    expect(text).not.toContain('SYSTEM-SECRET')
    expect(text).not.toContain('DEVELOPER-SECRET')
    expect(text).toContain('visible')
  })

  it('truncates long tool output and keeps reasoning out of the transcript', () => {
    const messages = [
      {
        role: 'assistant',
        content: [
          { type: 'reasoning', text: 'INTERNAL-DRAFT' },
          { type: 'tool-call', id: 'c1', name: 'read', input: {} },
        ],
      },
      message('tool', 'line\n'.repeat(500)),
    ] as RequestMessage[]
    const { text } = renderTranscript(messages, 10_000)
    expect(text).not.toContain('INTERNAL-DRAFT')
    expect(text).toContain('[tool read]')
    expect(text).toContain('…')
  })

  it('reports an empty transcript when there is nothing to read', () => {
    expect(renderTranscript([], 10_000)).toEqual({ text: '', elided: 0 })
    expect(renderTranscript([{ role: 'system', content: [{ type: 'text', text: 'sys' }] }] as RequestMessage[], 10_000))
      .toEqual({ text: '', elided: 0 })
  })

  it('keeps the conversation when a burst of tool output would fill the budget', () => {
    // A real coding Session ends on tool traffic: reading files, running
    // commands. Taking the newest messages alone spends the whole ceiling on
    // command output and drops the exchange the reader actually asked about.
    const messages: RequestMessage[] = [
      message('user', '这个目录能不能删？'),
      message('assistant', '先看体积再决定。'),
      ...Array.from({ length: 40 }, (_, index) => message('tool', `output ${index} `.repeat(60))),
    ]
    const { text } = renderTranscript(messages, 6_000)
    expect(text).toContain('这个目录能不能删？')
    expect(text).toContain('先看体积再决定。')
  })

  it('says so when the whole output budget went to tool traffic', () => {
    // Nothing to report is different from nothing worth reporting: a digest that
    // silently returns "no conversation" hides that the conversation exists.
    const messages: RequestMessage[] = [
      message('user', '读一下这些文件'),
      ...Array.from({ length: 40 }, (_, index) => message('tool', `file ${index} `.repeat(200))),
    ]
    const { text } = renderTranscript(messages, 5_000)
    expect(text).not.toBe('')
  })
})
