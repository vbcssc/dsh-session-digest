/**
 * Browser half: register `session-digest` as a right-Sidebar tab type, its page
 * body, and the page's own stylesheet.
 *
 * The Sidebar is a sibling of the conversation, not part of the composer, so
 * the digest sits beside the conversation instead of inside the input row.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import { DIGEST_ID, digestDefinition } from './definition.tsx'
import { en, NS, zh } from './locales.ts'
import { SessionDigestPage } from './SessionDigestPage.tsx'
import type { SessionDigestInjected } from './SessionDigestPage.tsx'
import { injectStyles } from './styles.ts'

/** Services this plugin reads: the two registries and the dictionaries. */
export const inject = ['slots', 'locale', 'sidebarRightTabs']

/**
 * Client plugin body.
 * @param ctx - the client root context.
 */
export function apply(ctx: ClientContext): void {
  const t = ctx.locale.bind(NS)
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-digest: dictionaries')
  ctx.effect(() => injectStyles(), 'session-digest: stylesheet')

  const injected = (): SessionDigestInjected => ({
    markdownLabels: {
      code: { copyLabel: t('markdown.copy'), copiedLabel: t('markdown.copied') },
      footnotes: t('markdown.footnotes'),
    },
  })

  ctx.effect(() => ctx.sidebarRightTabs.register(digestDefinition(t)), 'session-digest: tab type')
  // The keyed seat dispatches by tab type id, and `inject` is the business-face
  // factory, not a service list: those are the plugin's own `inject` above.
  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
    name: 'sidebar.right.pane.tab',
    key: DIGEST_ID,
    locale: NS,
    inject: injected,
  }, SessionDigestPage)), 'session-digest: page')
}
