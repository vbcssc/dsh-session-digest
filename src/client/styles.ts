/**
 * Class names and the injected stylesheet.
 *
 * A standalone plugin cannot use the shell's CSS Modules build, so the sheet
 * travels as text and the plugin body injects it once. Every class name is
 * prefixed, and every color, radius, and font size comes from a shell token so
 * the page follows the active theme.
 */

/** Class names the digest page applies, keyed by the role each one plays. */
export const css = {
  page: 'dsh-sd-page',
  pageHead: 'dsh-sd-page-head',
  pageIcon: 'dsh-sd-page-icon',
  pageHeading: 'dsh-sd-page-heading',
  pageTitle: 'dsh-sd-page-title',
  pageBody: 'dsh-sd-page-body',
  pageFoot: 'dsh-sd-page-foot',
  idle: 'dsh-sd-idle',
  hint: 'dsh-sd-hint',
  error: 'dsh-sd-error',
  settings: 'dsh-sd-settings',
  settingsHead: 'dsh-sd-settings-head',
  settingsTitle: 'dsh-sd-settings-title',
  settingsSaved: 'dsh-sd-settings-saved',
  field: 'dsh-sd-field',
  fieldLabel: 'dsh-sd-field-label',
  fieldInput: 'dsh-sd-field-input',
  fieldValue: 'dsh-sd-field-value',
  fieldHint: 'dsh-sd-field-hint',
  moreRow: 'dsh-sd-more-row',
  moreGlyph: 'dsh-sd-more-glyph',
  moreLabel: 'dsh-sd-more-label',
} as const

/** The stylesheet text; tokens only, no literal colors. */
export const STYLE_TEXT = `
.dsh-sd-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  /* The tab body wraps this page in 'display: contents', so a percentage height
     resolves against the pane rather than the content box and pushes the footer
     below the fold. The page grows to its content and lets the body scroll. */
  min-height: 0;
  padding: 12px;
  box-sizing: border-box;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
}
.dsh-sd-page-head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}
.dsh-sd-page-icon {
  display: inline-flex;
  flex: 0 0 auto;
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
}
.dsh-sd-page-icon svg {
  width: 16px;
  height: 16px;
}
.dsh-sd-page-heading {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dsh-sd-page-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 20px;
  font-weight: 600;
}
.dsh-sd-page-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 1.6;
  border-radius: var(--dsw-radius-sm);
}
.dsh-sd-page-body:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
}
.dsh-sd-page-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  flex: 0 0 auto;
  min-width: 0;
}
.dsh-sd-idle {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 20px;
}
.dsh-sd-hint {
  margin: 0;
  min-width: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-sd-error {
  margin: 0;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-sd-settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-sd-settings-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  min-height: 16px;
}
.dsh-sd-settings-title {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 600;
}
.dsh-sd-settings-saved {
  color: var(--dsw-alias-state-success-primary);
  font-size: 11px;
  animation: dsh-sd-fade 200ms ease-out;
}
@keyframes dsh-sd-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-sd-settings-saved { animation: none; }
}
.dsh-sd-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  /* The label may wrap; the field must not shrink to nothing, which is what a
     narrow Sidebar did to it while the label kept its width. */
  flex-wrap: wrap;
}
.dsh-sd-field-label {
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.dsh-sd-field-value {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  /* Shrinkable and wrappable: pinned at 0 0 auto, the token note ran past the
     pane edge on a narrow Sidebar and the digits were clipped away. */
  flex: 0 1 auto;
  flex-wrap: wrap;
  min-width: 0;
  margin-left: auto;
}
.dsh-sd-field-hint {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  /* Break instead of overflowing: "≈ 12000 token" must not render as "≈ 1200". */
  white-space: normal;
  overflow-wrap: anywhere;
}
/* The value must read as a field, not as a printed number: the shell's own
   inputs carry a visible stroke for exactly this reason. Layer 3 sits above this
   panel's layer 1 in both themes, so the box separates from its own surface. */
.dsh-sd-field-input {
  width: 104px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-3);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  text-align: right;
  transition: border-color 120ms ease-out;
}
.dsh-sd-field-input:hover {
  border-color: var(--dsw-alias-label-tertiary);
}
.dsh-sd-field-input:focus {
  border-color: var(--dsw-alias-state-business-primary);
  outline: none;
}
/* The More-tools row: sized and painted like the host menu's own items. */
.dsh-sd-more-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 34px;
  padding: 6px 8px;
  border: none;
  border-radius: var(--dsw-radius-md);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: left;
  cursor: pointer;
}
.dsh-sd-more-row:hover {
  background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-sd-more-row[aria-disabled='true'] {
  color: var(--dsw-alias-label-tertiary);
  cursor: default;
}
.dsh-sd-more-glyph {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--dsw-alias-menu-icon);
}
.dsh-sd-more-glyph svg {
  width: 14px;
  height: 14px;
}
/* Fills the remaining width and truncates, matching the host's own item label. */
.dsh-sd-more-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
`

/** Inject the stylesheet once per document. */
export function injectStyles(): () => void {
  const element = document.createElement('style')
  element.dataset.dshSessionDigest = ''
  element.textContent = STYLE_TEXT
  document.head.appendChild(element)
  return () => { element.remove() }
}
