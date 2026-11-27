/**
 * The More-tools row that opens the digest.
 *
 * The guide page's More menu resolves a row by looking its id up among the
 * registered cards, so this row opens the card rather than calling
 * `sidebarRight.openTab`. That service needs a mounted Session surface and
 * throws without one, which is exactly the state the guide page is in — the row
 * would be inert precisely where it is offered.
 */
import type { ReactNode } from 'react'
import { IconCompactOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { DIGEST_GUIDE_ENTRY_ID } from './definition.tsx'
import { css } from './styles.ts'

/** The business face the row is given at registration. */
export interface DigestMoreRowInjected {
  /** The row's text. */
  readonly label: string
  /** The row's supporting explanation, shown as its title. */
  readonly hint: string
}

/** Props of the row: the guide's owner share, plus the face above. */
export type DigestMoreRowProps = DigestMoreRowInjected & {
  /** Cards the More menu lists, addressed as `${kind}:${id}`. */
  readonly entries: readonly { readonly id: string; readonly label: string; readonly pinned: boolean }[]
  /** Open a listed card in the guide's place. */
  readonly onOpen: (id: string) => void
  /** Close the More menu; the owner expects a row to dismiss before it acts. */
  readonly onDismiss: () => void
}

/**
 * Render one More-tools row.
 * @param props.label - the row's text.
 * @param props.hint - supporting explanation, shown as the title.
 * @param props.entries - cards the More menu lists.
 * @param props.onOpen - opens a listed card by its guide entry id.
 * @param props.onDismiss - closes the More menu.
 * @returns the menu row.
 */
export function DigestMoreRow({
  label, hint, entries, onOpen, onDismiss,
}: DigestMoreRowProps): ReactNode {
  const listed = entries.some(entry => entry.id === DIGEST_GUIDE_ENTRY_ID)
  return (
    <button
      type="button"
      role="menuitem"
      className={css.moreRow}
      title={hint}
      aria-disabled={listed ? undefined : true}
      onClick={() => {
        onDismiss()
        if (listed) onOpen(DIGEST_GUIDE_ENTRY_ID)
      }}
    >
      <span className={css.moreGlyph} aria-hidden="true"><IconCompactOutlineRegular /></span>
      <span className={css.moreLabel}>{label}</span>
    </button>
  )
}
