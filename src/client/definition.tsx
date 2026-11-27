/** Static tab type declaration of the digest page. */
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import type { SidebarRightTabDefinition } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from './locales.ts'

/** Digest tab kind. */
export const DIGEST_KIND = 'session-digest'

/** The package name: the tab type id, the keyed Slot dispatch key, and the module identity. */
export const DIGEST_ID = 'dsh-session-digest'

/**
 * Declare the tab type, with no guide card.
 *
 * Omitting `guide` keeps the type off the guide page while leaving it usable:
 * this type's entry is the More-tools row, and a card as well would be a second
 * door to the same page.
 * @param t - the page's dictionary.
 * @returns the stage-one registration.
 */
export function digestDefinition(t: TranslateNS<'sessionDigest'>): SidebarRightTabDefinition {
  return {
    id: DIGEST_ID,
    kind: DIGEST_KIND,
    title: () => t('type.label'),
  }
}
