// @vitest-environment jsdom
/**
 * The registration contract is where the empty pane came from: the renderer
 * calls `inject` as a function and spreads its result onto the component, so a
 * service-name array registers cleanly, then throws while rendering and leaves
 * the pane blank — while the tab chip still shows, because the tab type
 * supplies that on its own.
 *
 * These cases pin what `apply` hands the registry, so the mistake cannot
 * return unnoticed.
 */
import { describe, expect, it, vi } from 'vitest'
import { apply } from '../src/client/index.ts'
import { DIGEST_ID } from '../src/client/definition.tsx'
import { zh } from '../src/client/locales.ts'

/** One captured slot registration. */
interface Captured {
  readonly name: string
  readonly options: Record<string, unknown>
  readonly component: unknown
}

/** One captured tab-type definition. */
interface CapturedType {
  readonly id: string
  readonly kind: string
  title: () => string
}

/**
 * Run `apply` against a minimal client context, capturing what it registers.
 * @returns the captured slot registration, tab type, and dictionary registration.
 */
function runApply() {
  const slots: Captured[] = []
  const types: CapturedType[] = []
  const dictionaries: { ns: string; dicts: Record<string, Record<string, string>> }[] = []
  const effects: (() => unknown)[] = []

  const locale = {
    bind: (ns: string) => (key: string) => {
      const dict = dictionaries.find(entry => entry.ns === ns)?.dicts
      const table = dict?.['zh'] as Record<string, string> | undefined
      return table?.[key] ?? key
    },
    register: (ns: string, dicts: Record<string, Record<string, string>>) => {
      dictionaries.push({ ns, dicts })
      return () => {}
    },
  }

  const opened: string[] = []
  const ctx = {
    locale,
    sidebarRight: { openTab: (kind: string) => { opened.push(kind) } },
    sidebarRightTabs: {
      register: (definition: CapturedType) => {
        types.push(definition)
        return () => {}
      },
    },
    slots: {
      // `ctx.slots.inject(key, callback)` waits for the declaration, then
      // registers; running the callback immediately is what these cases check.
      inject: (_key: string, callback: () => unknown) => {
        callback()
        return () => {}
      },
      register: (options: Record<string, unknown>, component: unknown) => {
        slots.push({ name: String(options['name']), options, component })
        return () => {}
      },
    },
    effect: (factory: () => unknown) => {
      effects.push(factory)
      const disposer = factory()
      return () => { if (typeof disposer === 'function') disposer() }
    },
  }

  apply(ctx as never)
  return { slots, types, dictionaries, opened }
}

describe('client apply', () => {
  it('registers the digest tab type, its page, and the More-tools row', () => {
    const { slots, types } = runApply()
    expect(types.map(type => type.kind)).toEqual(['session-digest'])
    expect(types[0]?.id).toBe(DIGEST_ID)
    expect(slots.map(slot => slot.name)).toEqual([
      'sidebar.right.pane.tab',
      'sidebar.right.tab.guide.actions',
    ])
    expect(slots[0]?.options['key']).toBe(DIGEST_ID)
  })

  it('declares no guide card, so the More-tools row is the only entry', () => {
    // A card would be a second door to the same page; the row opens the type
    // directly, so nothing on the guide depends on the card existing.
    const { types } = runApply()
    expect(types[0]?.guide).toBeUndefined()
  })

  it('opens the digest from the More-tools row', () => {
    const { slots, opened } = runApply()
    const row = slots.find(slot => slot.name === 'sidebar.right.tab.guide.actions')
    const face = (row?.options['inject'] as () => { label: string; onSelect: () => void })()
    expect(face.label).toBe(zh['more.row'])
    face.onSelect()
    expect(opened).toEqual(['session-digest'])
  })

  it('supplies inject as the business-face factory the renderer calls', () => {
    const { slots } = runApply()
    const inject = slots[0]?.options['inject']
    // A service-name array is the mistake this guards: it is truthy, so it
    // registers, then throws when the renderer calls it.
    expect(typeof inject).toBe('function')

    const face = (inject as () => { markdownLabels: { code: { copyLabel: string } } })()
    expect(face.markdownLabels.code.copyLabel).toBe(zh['markdown.copy'])
  })

  it('registers both dictionaries so copy never falls through to the raw key', () => {
    const { dictionaries } = runApply()
    expect(dictionaries.map(entry => entry.ns)).toEqual(['sessionDigest'])
    expect(Object.keys(dictionaries[0]?.dicts ?? {}).sort()).toEqual(['en', 'zh'])
  })

  it('titles the chip and its guide entry from the dictionary', () => {
    const { types } = runApply()
    expect(types[0]?.title()).toBe(zh['type.label'])
  })

  it('declares the tab type before the page that dispatches through it', () => {
    const order: string[] = []
    const locale = { bind: () => (key: string) => key, register: () => { order.push('locale'); return () => {} } }
    const ctx = {
      locale,
      sidebarRight: { openTab: () => {} },
      sidebarRightTabs: { register: () => { order.push('type'); return () => {} } },
      slots: {
        inject: (_k: string, cb: () => unknown) => { cb(); return () => {} },
        register: () => { order.push('page'); return () => {} },
      },
      effect: (factory: () => unknown) => { factory(); return () => {} },
    }
    apply(ctx as never)
    // The page dispatches by tab type id, so its type has to exist first; the
    // More-tools row comes last because it opens that type.
    expect(order).toEqual(['locale', 'type', 'page', 'page'])
  })
})
