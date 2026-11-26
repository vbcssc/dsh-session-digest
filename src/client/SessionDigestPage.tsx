/**
 * The `session-digest` page: summarize this conversation beside it, without
 * interrupting it.
 *
 * The page lives in the right Sidebar, which is a sibling of the conversation
 * rather than part of it, so reading a digest never competes with the composer.
 * Requesting one is an explicit act: the page opens on its Start button, and a
 * finished digest carries a Copy control.
 *
 * The page reads only the current Session id; the transcript, the route, and
 * the model call all stay on the Host.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import {
  Button, IconCompactOutlineRegular, MarkdownText, useClipboardCopy,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { MarkdownLabels } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { loadLimits, streamDigest } from './request.ts'
import type { DigestLimits } from '../settings.ts'
import { LimitsSection } from './LimitsSection.tsx'
import { css } from './styles.ts'

/** Registration-side business face of the digest page. */
export interface SessionDigestInjected {
  /** Markdown chrome labels the summary renderer requires. */
  readonly markdownLabels: MarkdownLabels
}

/** Props of the page body: the addressed Session, the injected labels, and the dictionary. */
export type SessionDigestPageProps =
  & Pick<PropsRuntime<'sidebar.right.pane.tab'>, 'sessionId'>
  & SessionDigestInjected
  & PropsLocale<'sessionDigest'>

/** One attempt's rendered state; `text` grows while the Host streams. */
interface Attempt {
  readonly text: string
  readonly status: 'streaming' | 'done' | 'failed'
  readonly error?: string
  /** Why the finished summary is incomplete while still worth reading. */
  readonly truncated?: string
  readonly elided: boolean
}

/**
 * Render the digest page for the addressed Session.
 * @param props.sessionId - Session to summarize; the page is inert without one.
 * @param props.t - the page's dictionary.
 * @param props.markdownLabels - labels the summary renderer needs.
 * @returns the page body.
 */
export function SessionDigestPage({
  sessionId, t, markdownLabels,
}: SessionDigestPageProps): ReactNode {
  const [attempt, setAttempt] = useState<Attempt | undefined>(undefined)
  const [limits, setLimits] = useState<DigestLimits>(() => loadLimits())
  const running = useRef<AbortController | null>(null)
  const { copied, onCopy } = useClipboardCopy(attempt?.status === 'done' ? attempt.text : '')

  // One owner for the in-flight request: hiding the tab, switching Session, or
  // starting another attempt must not leave a stream writing into a dead page.
  const cancel = useCallback(() => {
    running.current?.abort()
    running.current = null
  }, [])

  useEffect(() => cancel, [cancel])

  // A digest describes one conversation, so the tab dropping its Session must
  // not carry the previous conversation's summary into the next one.
  useEffect(() => {
    setAttempt(undefined)
  }, [sessionId])

  const run = useCallback((target: string) => {
    cancel()
    const controller = new AbortController()
    running.current = controller
    setAttempt({ text: '', status: 'streaming', elided: false })
    void streamDigest(target, (fragment) => {
      if (controller.signal.aborted) return
      setAttempt(previous => previous === undefined
        ? previous
        : { ...previous, text: previous.text + fragment })
    }, controller.signal, { failed: t('panel.failed') }, limits).then((outcome) => {
      if (controller.signal.aborted) return
      if (running.current === controller) running.current = null
      setAttempt(previous => ({
        text: previous?.text ?? '',
        status: outcome.error === undefined ? 'done' : 'failed',
        ...outcome.error === undefined ? {} : { error: outcome.error },
        ...outcome.truncated === undefined ? {} : { truncated: outcome.truncated },
        elided: outcome.elided,
      }))
    })
  }, [cancel, t, limits])

  const status = attempt?.status
  const ready = sessionId !== undefined && status !== 'streaming'
  const startLabel = attempt === undefined ? t('panel.start') : t('panel.rerun')
  const hint = status === 'failed'
    ? attempt?.error ?? t('panel.failed')
    : attempt?.truncated !== undefined
      ? attempt.truncated
      : attempt?.elided === true ? t('panel.truncated') : t('panel.description')

  const body = attempt === undefined
    ? <p className={css.idle}>{sessionId === undefined ? t('panel.noSession') : t('panel.idle')}</p>
    : attempt.text === ''
      ? <p className={css.hint}>{status === 'streaming' ? t('panel.loading') : t('panel.empty')}</p>
      : <MarkdownText text={attempt.text} labels={markdownLabels} variant="compact" />

  return (
    <div className={css.page}>
      <header className={css.pageHead}>
        <span className={css.pageIcon} aria-hidden="true">
          <IconCompactOutlineRegular />
        </span>
        <div className={css.pageHeading}>
          <h2 className={css.pageTitle}>{t('page.title')}</h2>
          <p className={status === 'failed' ? css.error : css.hint}>{hint}</p>
        </div>
      </header>
      <LimitsSection
        text={{
          title: t('settings.title'),
          maxInputChars: t('settings.maxInputChars'),
          maxOutputTokens: t('settings.maxOutputTokens'),
          timeoutMs: t('settings.timeoutMs'),
          saved: t('settings.saved'),
          failed: t('panel.saveFailed'),
          approxTokens: t('settings.approxTokens'),
        }}
        onChange={setLimits}
      />
      <div
        className={css.pageBody}
        tabIndex={0}
        aria-live="polite"
        aria-busy={status === 'streaming'}
      >
        {body}
      </div>
      <footer className={css.pageFoot}>
        {status === 'done' && (
          <Button variant="ghost" size="sm" onClick={onCopy}>
            {copied ? t('panel.copied') : t('panel.copy')}
          </Button>
        )}
        <Button
          variant={attempt === undefined ? 'primary' : 'ghost'}
          size="sm"
          disabled={!ready}
          onClick={() => { if (sessionId !== undefined) run(sessionId) }}
        >
          {startLabel}
        </Button>
      </footer>
    </div>
  )
}
