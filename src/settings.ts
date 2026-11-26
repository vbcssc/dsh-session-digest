/**
 * The reader's own digest limits: the three numbers that shape one digest.
 *
 * They belong to the panel that displays them, not to the deployment: a
 * `Config` field would make them read-only for anyone who does not edit
 * `cordis.patch.yml`, and a Host-side store would need its own route, which costs
 * the pane on every Host that has not restarted since the route was added. So
 * the panel keeps them and sends them with each digest request; this module owns
 * what a value is allowed to be on both sides of that trip.
 */

/** One complete set of reader-adjustable limits. */
export interface DigestLimits {
  /** Character ceiling for the rendered transcript; values below the floor are clamped. */
  maxInputChars: number
  /** Output-token cap for one digest request. */
  maxOutputTokens: number
  /** End-to-end deadline for one digest request, in milliseconds. */
  timeoutMs: number
}

/** The deployment defaults, also what the panel starts from. */
export const DEFAULT_LIMITS: DigestLimits = {
  maxInputChars: 48_000,
  maxOutputTokens: 8_000,
  timeoutMs: 90_000,
}

/** Smallest value each field accepts; the panel's inputs carry the same floors. */
export const LIMIT_FLOORS: DigestLimits = {
  maxInputChars: 1_000,
  maxOutputTokens: 64,
  timeoutMs: 1_000,
}

/** Replace one value below its floor with the floor, and a non-finite one with the default. */
function clamp(value: number, floor: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.max(floor, Math.floor(value))
}

/**
 * Validate one limits object, coercing every field into its accepted range.
 *
 * Both sides call this: the panel before it saves, the Host before it spends the
 * values, so an edited-then-emptied field cannot reach a model request as NaN.
 * @param raw - the candidate values; absent fields take their defaults.
 * @returns the usable limits.
 */
export function normalizeLimits(raw: Partial<DigestLimits>): DigestLimits {
  return {
    maxInputChars: clamp(raw.maxInputChars ?? DEFAULT_LIMITS.maxInputChars, LIMIT_FLOORS.maxInputChars, DEFAULT_LIMITS.maxInputChars),
    maxOutputTokens: clamp(raw.maxOutputTokens ?? DEFAULT_LIMITS.maxOutputTokens, LIMIT_FLOORS.maxOutputTokens, DEFAULT_LIMITS.maxOutputTokens),
    timeoutMs: clamp(raw.timeoutMs ?? DEFAULT_LIMITS.timeoutMs, LIMIT_FLOORS.timeoutMs, DEFAULT_LIMITS.timeoutMs),
  }
}
