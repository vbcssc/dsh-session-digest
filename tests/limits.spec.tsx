// @vitest-environment jsdom
/**
 * The limits section is the one place a reader edits numbers, so its feedback
 * has to match what actually happened: a click on empty space must not claim a
 * save, and the note that follows a real save must clear itself.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { LimitsSection } from '../src/client/LimitsSection.tsx'
import { LIMITS_STORAGE_KEY } from '../src/client/request.ts'
import { STYLE_TEXT } from '../src/client/styles.ts'

/** The section's copy, in the keys the component asks for. */
const text = {
  title: '限制',
  maxInputChars: '输入上限（字符）',
  maxOutputTokens: '输出上限（token）',
  timeoutMs: '时限（毫秒）',
  approxTokens: '≈ {tokens} token',
  saved: '已保存',
  failed: '保存失败',
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
})

/** Render the section and report every change it announces. */
function mount() {
  const onChange = vi.fn()
  render(<LimitsSection text={text} onChange={onChange} />)
  return { onChange }
}

describe('LimitsSection', () => {
  it('shows the stored values as editable fields', () => {
    localStorage.setItem(LIMITS_STORAGE_KEY, JSON.stringify({ maxInputChars: 20_000, maxOutputTokens: 4_000, timeoutMs: 30_000 }))
    mount()
    const fields = screen.getAllByRole('spinbutton') as HTMLInputElement[]
    expect(fields.map(field => field.value)).toEqual(['20000', '4000', '30000'])
    // A printed number would not be an input at all; this is what the reader
    // needs to see to know the value can be changed.
    for (const field of fields) expect(field.tagName).toBe('INPUT')
  })

  it('does not claim a save when a field was only visited', () => {
    // Blur fires on a click anywhere else on the page; without an edit there is
    // nothing to save and nothing to report.
    const { onChange } = mount()
    const field = screen.getAllByRole('spinbutton')[1] as HTMLInputElement
    fireEvent.focus(field)
    fireEvent.blur(field)
    expect(screen.queryByText(text.saved)).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('saves an edit and stores it', () => {
    const { onChange } = mount()
    const field = screen.getAllByRole('spinbutton')[1] as HTMLInputElement
    fireEvent.change(field, { target: { value: '4321' } })
    fireEvent.blur(field)
    expect(screen.getByText(text.saved)).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(LIMITS_STORAGE_KEY) ?? '{}').maxOutputTokens).toBe(4_321)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ maxOutputTokens: 4_321 }))
  })

  it('clears the saved note by itself', () => {
    // A note that stays forever reads as the current state of the section, not
    // as feedback for the edit that produced it.
    vi.useFakeTimers()
    mount()
    const field = screen.getAllByRole('spinbutton')[1] as HTMLInputElement
    fireEvent.change(field, { target: { value: '4321' } })
    fireEvent.blur(field)
    expect(screen.getByText(text.saved)).toBeTruthy()
    act(() => { vi.advanceTimersByTime(2_500) })
    expect(screen.queryByText(text.saved)).toBeNull()
  })

  it('raises a value below its floor before it stores it', () => {
    mount()
    const field = screen.getAllByRole('spinbutton')[1] as HTMLInputElement
    fireEvent.change(field, { target: { value: '1' } })
    fireEvent.blur(field)
    expect(field.value).toBe('64')
    expect(JSON.parse(localStorage.getItem(LIMITS_STORAGE_KEY) ?? '{}').maxOutputTokens).toBe(64)
  })
})

describe('the input ceiling in tokens', () => {
  it('shows the token equivalent beside the character ceiling', async () => {
    // The ceiling is enforced in characters but compared against a token
    // budget, so the interface has to bridge the two rather than leave the
    // reader dividing by four in their head.
    localStorage.setItem(LIMITS_STORAGE_KEY, JSON.stringify({ maxInputChars: 48_000, maxOutputTokens: 8_000, timeoutMs: 90_000 }))
    render(<LimitsSection text={text} onChange={vi.fn()} />)
    expect(screen.getByText('≈ 12000 token')).toBeTruthy()
  })

  it('follows the field while it is edited', () => {
    render(<LimitsSection text={text} onChange={vi.fn()} />)
    const field = screen.getAllByRole('spinbutton')[0] as HTMLInputElement
    fireEvent.change(field, { target: { value: '20000' } })
    expect(screen.getByText('≈ 5000 token')).toBeTruthy()
  })

  it('shows no equivalent for a blank field', () => {
    render(<LimitsSection text={text} onChange={vi.fn()} />)
    const field = screen.getAllByRole('spinbutton')[0] as HTMLInputElement
    fireEvent.change(field, { target: { value: '' } })
    expect(screen.queryByText(/≈/)).toBeNull()
  })
})

describe('the limits layout', () => {
  /** The declaration block of one class in the injected sheet. */
  const rule = (name: string): string => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`\\.${escaped}\\s*\\{([^}]*)\\}`).exec(STYLE_TEXT)?.[1] ?? ''
  }

  it('lets the token equivalent wrap instead of being clipped', () => {
    // A narrow Sidebar used to clip the note: its text was wider than the box it
    // sat in, so "≈ 12000 token" rendered as "≈ 1200". jsdom has no layout, so
    // this pins the declarations that caused the clip rather than pixels.
    expect(rule('dsh-sd-field-hint')).not.toContain('nowrap')
    // A pinned value group cannot reflow, which is what pushed the note out.
    expect(rule('dsh-sd-field-value')).not.toMatch(/flex:\s*0\s+0\s+auto/)
  })

  it('keeps every token amount inside the panel', () => {
    // Whatever the copy grows to, the note has to break rather than run past the
    // pane edge; overflow was what hid the digits.
    expect(rule('dsh-sd-field-hint')).toMatch(/overflow-wrap|word-break/)
  })
})
