/** Static tab type and guide declaration of the digest page. */
import type { TranslateNS } from '@deepseek-ai/dsh-client-locale/client'
import { IconCompactOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import type { SidebarRightTabDefinition } from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from './locales.ts'

/** Digest tab kind. */
export const DIGEST_KIND = 'session-digest'

/** The package name: the tab type id, the keyed Slot dispatch key, and the module identity. */
export const DIGEST_ID = 'dsh-session-digest'

/**
 * Declare the tab type: its name and the guide card that opens it.
 *
 * The band stays at its default, `extension`: this type ships outside the
 * product, so it declares nothing and outranks no viewer it did not replace.
 * @param t - the page's dictionary.
 * @returns the stage-one registration.
 */
export function digestDefinition(t: TranslateNS<'sessionDigest'>): SidebarRightTabDefinition {
  return {
    id: DIGEST_ID,
    kind: DIGEST_KIND,
    title: () => t('type.label'),
    guide: [{
      id: 'digest',
      order: 45,
      title: () => t('guide.title'),
      description: () => t('guide.description'),
      icon: IconCompactOutlineRegular,
    }],
  }
}
