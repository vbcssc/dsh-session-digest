/**
 * A provider's terminal chunk decides what the reader is told. The shapes below
 * produced summaries that were silently empty or silently cut off mid-sentence,
 * so each is pinned with the report it must now carry.
 */
import { describe, expect, it } from 'vitest'
import { finishOutcome } from '../src/finish.ts'

describe('finishOutcome', () => {
  it('reports a provider error with its code as a failure', () => {
    const reason = { kind: 'error', failure: { message: '503: Service temporarily unavailable', code: 'SERVER' } }
    expect(finishOutcome({ reason }, 0, 'p', 'm')).toEqual({
      failure: '503: Service temporarily unavailable (SERVER)',
    })
  })

  it('reports an error that carries no code', () => {
    expect(finishOutcome({ reason: { kind: 'error', failure: { message: 'boom' } } }, 0, 'p', 'm'))
      .toEqual({ failure: 'boom' })
  })

  it('treats an exhausted reasoning budget with no text as a failure', () => {
    const outcome = finishOutcome({ reason: { kind: 'max-tokens' } }, 0, 'p', 'm')
    expect(outcome.failure).toContain('output budget')
    expect(outcome.failure).toContain('p/m')
    expect(outcome.truncated).toBeUndefined()
  })

  it('reports a cut-off summary as truncated rather than failed', () => {
    // The text is still there and still worth reading: calling this a failure
    // would throw away a shorter digest.
    const outcome = finishOutcome({ reason: { kind: 'max-tokens' } }, 900, 'p', 'm')
    expect(outcome.truncated).toContain('cut off')
    expect(outcome.truncated).toContain('p/m')
    expect(outcome.failure).toBeUndefined()
  })

  it('reports nothing for a normal stop', () => {
    expect(finishOutcome({ reason: { kind: 'stop' } }, 400, 'p', 'm')).toEqual({})
  })

  it('reports nothing for a finish chunk that carries no reason', () => {
    expect(finishOutcome({}, 0, 'p', 'm')).toEqual({})
  })
})
