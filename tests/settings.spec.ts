/**
 * The panel shows three limits, so a digest has to run with exactly those. The
 * clamping is asserted because the Host writes its own answer back into the
 * inputs: a value the panel shows but the Host ignores would be a lie the reader
 * cannot see.
 */
import { describe, expect, it } from 'vitest'
import { DEFAULT_LIMITS, LIMIT_FLOORS, normalizeLimits } from '../src/settings.ts'

describe('normalizeLimits', () => {
  it('keeps a value the reader typed', () => {
    expect(normalizeLimits({ maxInputChars: 20_000, maxOutputTokens: 4_000, timeoutMs: 30_000 }))
      .toEqual({ maxInputChars: 20_000, maxOutputTokens: 4_000, timeoutMs: 30_000 })
  })

  it('raises a value below its floor instead of accepting it', () => {
    const limits = normalizeLimits({ maxInputChars: 10, maxOutputTokens: 1, timeoutMs: 5 })
    expect(limits.maxInputChars).toBe(LIMIT_FLOORS.maxInputChars)
    expect(limits.maxOutputTokens).toBe(LIMIT_FLOORS.maxOutputTokens)
    expect(limits.timeoutMs).toBe(LIMIT_FLOORS.timeoutMs)
  })

  it('fills absent fields from the defaults', () => {
    expect(normalizeLimits({})).toEqual(DEFAULT_LIMITS)
  })

  it('replaces a non-finite value with the default', () => {
    // The input is a number field, so an emptied one arrives as NaN.
    const limits = normalizeLimits({ maxInputChars: Number.NaN, maxOutputTokens: Number.POSITIVE_INFINITY })
    expect(limits.maxInputChars).toBe(DEFAULT_LIMITS.maxInputChars)
    expect(limits.maxOutputTokens).toBe(DEFAULT_LIMITS.maxOutputTokens)
  })

  it('drops a fractional value to a whole one', () => {
    expect(normalizeLimits({ maxInputChars: 12_345.9 }).maxInputChars).toBe(12_345)
  })
})
