/** Static tab type and guide declaration of the digest page. */
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import { IconCompactOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SidebarRightTabDefinition } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from './locales.ts'

/** Digest tab kind. */
export const DIGEST_KIND = 'session-digest'

/** The package name: the tab type id, the keyed Slot dispatch key, and the module identity. */
export const DIGEST_ID = 'dsh-session-digest'

/** The guide card id, unique within this kind. */
export const DIGEST_CARD_ID = 'digest'

/**
 * The card id the guide's More menu dispatches on: `${kind}:${entry id}`.
 *
 * The More menu resolves a row by looking the id up among the registered cards,
 * so the row can only work for a card that exists.
 */
export const DIGEST_GUIDE_ENTRY_ID = `${DIGEST_KIND}:${DIGEST_CARD_ID}`

/**
 * Declare the tab type and its guide card.
 *
 * The card stays registered even though the More-tools row is the entry readers
 * are meant to use: the guide's More menu resolves a row through the registered
 * cards, so without the card there is nothing for the row to open. Unpinning the
 * card in the guide hides it from the guide page while leaving it openable.
 * @param t - the page's dictionary.
 * @returns the stage-one registration.
 */
export function digestDefinition(t: TranslateNS<'sessionDigest'>): SidebarRightTabDefinition {
  return {
    id: DIGEST_ID,
    kind: DIGEST_KIND,
    title: () => t('type.label'),
    guide: [{
      id: DIGEST_CARD_ID,
      order: 45,
      title: () => t('more.row'),
      description: () => t('more.rowHint'),
      icon: IconCompactOutlineRegular,
    }],
  }
}
