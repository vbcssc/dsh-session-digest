/** Reading a provider outcome off the terminal chunk of a model stream. */

/** The failure fields a provider adapter reports through a `finish` chunk. */
interface FinishReason {
  readonly kind?: string
  readonly failure?: { readonly message?: string; readonly code?: string }
}

/** What a finished model stream left behind. */
export interface StreamOutcome {
  /**
   * Why the attempt produced no summary, or `undefined`.
   *
   * Distinct from {@link truncated}: nothing was written, so there is nothing to
   * read.
   */
  readonly failure?: string
  /**
   * Why the summary stops early while still worth reading, or `undefined`.
   *
   * A summary cut off at the output budget is a shorter digest, not a failed
   * one; reporting the two together would either discard usable text or hide
   * that it is incomplete.
   */
  readonly truncated?: string
}

/**
 * Read a provider outcome out of a finished stream.
 *
 * A failed provider request does not throw: the adapter ends the stream with a
 * `finish` chunk whose reason carries the failure. A stream that stopped at the
 * output cap is reported too — a reasoning model can spend the whole budget on
 * its reasoning before writing any answer, and either way the summary stops
 * where the budget ran out.
 * @param chunk - the terminal chunk.
 * @param emitted - characters of summary text streamed before the end.
 * @param provider - provider route, named in the reports.
 * @param model - model id, named in the reports.
 * @returns the failure or truncation, and an empty object when the request succeeded.
 */
export function finishOutcome(
  chunk: { reason?: unknown },
  emitted: number,
  provider: string,
  model: string,
): StreamOutcome {
  const reason = chunk.reason as FinishReason | undefined
  if (reason?.kind === 'error') {
    const message = reason.failure?.message ?? 'the provider reported an error'
    return { failure: reason.failure?.code === undefined ? message : `${message} (${reason.failure.code})` }
  }
  if (reason?.kind === 'max-tokens') {
    return emitted === 0
      ? { failure: `the model spent its whole output budget on reasoning before writing a summary (${provider}/${model}); raise maxOutputTokens` }
      : { truncated: `the summary was cut off at the output budget (${provider}/${model}); raise maxOutputTokens for a complete one` }
  }
  return {}
}
