/**
 * The reader's own digest limits, editable beside the summary.
 *
 * The three numbers that shape a digest — input ceiling, output budget, and
 * deadline — are the ones a reader adjusts after the first result is too short
 * or too slow, so they belong on the page rather than in `cordis.patch.yml`.
 * A field saves on blur or Enter and the values go with the next digest request,
 * so the section needs no route of its own and works on any Host.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { loadLimits, saveLimits } from './request.ts'
import { LIMIT_FLOORS } from '../settings.ts'
import type { DigestLimits } from '../settings.ts'
import { css } from './styles.ts'

/** The page's copy keys this section renders. */
export interface LimitsSectionText {
  readonly title: string
  readonly maxInputChars: string
  readonly maxOutputTokens: string
  readonly timeoutMs: string
  /** Copy carrying a `{tokens}` placeholder, e.g. "≈ {tokens} tokens". */
  readonly approxTokens: string
  /** Shown briefly after a field was saved. */
  readonly saved: string
  /** Shown when this browser refuses to keep the value. */
  readonly failed: string
}

/** What the section reports back to the page. */
export interface LimitsSectionProps {
  readonly text: LimitsSectionText
  /**
   * Receives every accepted change.
   *
   * The page holds the values it will send with the next digest; this section is
   * only the editor, so the two never disagree about which numbers are in force.
   */
  readonly onChange: (limits: DigestLimits) => void
}

/** One editable field, in the order the section shows them. */
const FIELDS: readonly { key: keyof DigestLimits; floor: number }[] = [
  { key: 'maxInputChars', floor: LIMIT_FLOORS.maxInputChars },
  { key: 'maxOutputTokens', floor: LIMIT_FLOORS.maxOutputTokens },
  { key: 'timeoutMs', floor: LIMIT_FLOORS.timeoutMs },
]

/** The section's editable strings. */
type Draft = Record<keyof DigestLimits, string>

/** How long the saved note stays before it clears itself. */
const SAVED_NOTE_MS = 2_000

/**
 * Render the limits section.
 * @param props.text - the section's copy.
 * @param props.onChange - receives every accepted change.
 * @returns the section.
 */
export function LimitsSection({ text, onChange }: LimitsSectionProps): ReactNode {
  const [draft, setDraft] = useState<Draft>(() => asDraft(loadLimits()))
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle')
  const noteTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // What is actually in force. Comparing against the draft instead would treat
  // every keystroke as a change and then find nothing left to save on blur.
  const inForce = useRef<DigestLimits>(loadLimits())

  // The note is feedback for one edit, not a state of the section: it clears
  // itself so a later glance cannot read it as "the last thing you did".
  useEffect(() => () => { clearTimeout(noteTimer.current) }, [])

  const announce = useCallback((next: 'saved' | 'failed') => {
    clearTimeout(noteTimer.current)
    setStatus(next)
    noteTimer.current = setTimeout(() => setStatus('idle'), SAVED_NOTE_MS)
  }, [])

  const commit = useCallback((key: keyof DigestLimits, raw: string) => {
    const floor = FIELDS.find(field => field.key === key)?.floor ?? 1
    const parsed = Number.parseInt(raw, 10)
    const value = Number.isFinite(parsed) ? Math.max(floor, parsed) : floor
    // Leaving a field without changing what is in force is not an edit —
    // including the blur that a click on empty space produces.
    if (value === inForce.current[key]) {
      setDraft(asDraft(inForce.current))
      return
    }
    const next = saveLimits({ ...inForce.current, [key]: value })
    inForce.current = next
    setDraft(asDraft(next))
    announce(canStore() ? 'saved' : 'failed')
    onChange(next)
  }, [announce, onChange])

  const labels: Record<keyof DigestLimits, string> = {
    maxInputChars: text.maxInputChars,
    maxOutputTokens: text.maxOutputTokens,
    timeoutMs: text.timeoutMs,
  }
  const note = status === 'saved' ? text.saved : status === 'failed' ? text.failed : ''

  return (
    <section className={css.settings}>
      <header className={css.settingsHead}>
        <h3 className={css.settingsTitle}>{text.title}</h3>
        {note === '' ? null : <span className={status === 'failed' ? css.error : css.settingsSaved}>{note}</span>}
      </header>
      {FIELDS.map(field => (
        <label key={field.key} className={css.field}>
          <span className={css.fieldLabel}>{labels[field.key]}</span>
          <span className={css.fieldValue}>
            <input
              className={css.fieldInput}
              type="number"
              min={field.floor}
              step={1}
              value={draft[field.key]}
              onChange={event => setDraft({ ...draft, [field.key]: event.target.value })}
              onBlur={event => commit(field.key, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
            />
            {field.key === 'maxInputChars'
              ? <span className={css.fieldHint}>{approxTokens(draft[field.key], text.approxTokens)}</span>
              : null}
          </span>
        </label>
      ))}
    </section>
  )
}

/** Characters per token in the harness's own density estimate. */
const CHARS_PER_TOKEN = 4

/**
 * Price an input ceiling in tokens the way the harness prices context.
 *
 * The ceiling is counted in characters because that is what this plugin
 * measures, but a reader compares it against a token budget, so the equivalent
 * is shown beside it rather than left as an unconvertible number.
 * @param raw - the field's current text.
 * @param template - copy carrying the `{tokens}` placeholder.
 * @returns the equivalent in tokens, or an empty string while the field is blank.
 */
function approxTokens(raw: string, template: string): string {
  const chars = Number.parseInt(raw, 10)
  if (!Number.isFinite(chars) || chars <= 0) return ''
  return template.replace('{tokens}', String(Math.ceil(chars / CHARS_PER_TOKEN)))
}

/** Whether this page can keep the values between visits. */
function canStore(): boolean {
  try {
    return typeof localStorage !== 'undefined'
  } catch {
    return false
  }
}

/** Render one limits set as the section's editable strings. */
function asDraft(limits: DigestLimits): Draft {
  return {
    maxInputChars: String(limits.maxInputChars),
    maxOutputTokens: String(limits.maxOutputTokens),
    timeoutMs: String(limits.timeoutMs),
  }
}
