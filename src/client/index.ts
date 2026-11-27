/**
 * Browser half: register `session-digest` as a right-Sidebar tab type, its page
 * body, its More-tools row, and the page's own stylesheet.
 *
 * The Sidebar is a sibling of the conversation, not part of the composer, so
 * the digest sits beside the conversation instead of inside the input row. Its
 * entry is the More-tools row rather than a guide card: the card would be a
 * second door to the same room.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import { DIGEST_KIND, DIGEST_ID, digestDefinition } from './definition.tsx'
import { DigestMoreRow } from './DigestMoreRow.tsx'
import type { DigestMoreRowInjected } from './DigestMoreRow.tsx'
import { en, NS, zh } from './locales.ts'
import { SessionDigestPage } from './SessionDigestPage.tsx'
import type { SessionDigestInjected } from './SessionDigestPage.tsx'
import { injectStyles } from './styles.ts'

/** Services this plugin reads: the registries, the Sidebar navigation, and the dictionaries. */
export const inject = ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight']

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

  // The More-tools row. `slots.inject` waits for the seat to be declared: it
  // belongs to the host's guide page, so a different load order is not an error —
  // the row attaches once the declaration shows up.
  const moreRow = (): DigestMoreRowInjected => ({
    label: t('more.row'),
    hint: t('more.rowHint'),
    onSelect: () => { ctx.sidebarRight.openTab(DIGEST_KIND) },
  })
  ctx.effect(() => ctx.slots.inject('sidebar.right.tab.guide.actions', () => ctx.slots.register({
    name: 'sidebar.right.tab.guide.actions',
    id: DIGEST_ID,
    locale: NS,
    inject: moreRow,
  }, DigestMoreRow)), 'session-digest: more-tools row')
}
