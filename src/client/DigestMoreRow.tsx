/**
 * The More-tools row that opens the digest.
 *
 * The guide page renders one card per registered `guide` entry, so a type that
 * offers a row here omits its card; the row is then the only entry.
 */
import type { ReactNode } from 'react'
import { IconCompactOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { css } from './styles.ts'

/** The business face the row is given at registration. */
export interface DigestMoreRowInjected {
  /** The row's text. */
  readonly label: string
  /** The row's supporting explanation, shown as its title. */
  readonly hint: string
  /** Open the digest page in the Sidebar. */
  readonly onSelect: () => void
}

/** Props of the row: the guide's owner share, plus the face above. */
export type DigestMoreRowProps = DigestMoreRowInjected & {
  /** Close the More menu; the owner expects a row to dismiss before it acts. */
  readonly onDismiss: () => void
}

/**
 * Render one More-tools row.
 * @param props.label - the row's text.
 * @param props.hint - supporting explanation, shown as the title.
 * @param props.onSelect - opens the digest page.
 * @param props.onDismiss - closes the More menu.
 * @returns the menu row.
 */
export function DigestMoreRow({ label, hint, onSelect, onDismiss }: DigestMoreRowProps): ReactNode {
  return (
    <button
      type="button"
      role="menuitem"
      className={css.moreRow}
      title={hint}
      onClick={() => {
        onDismiss()
        onSelect()
      }}
    >
      <span className={css.moreGlyph} aria-hidden="true"><IconCompactOutlineRegular /></span>
      <span className={css.moreLabel}>{label}</span>
    </button>
  )
}
