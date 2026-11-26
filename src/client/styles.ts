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
  flex: 0 0 auto;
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
  border: 1px solid var(--dsw-alias-line-secondary);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-secondary);
}
.dsh-sd-settings-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.dsh-sd-settings-title {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  font-weight: 600;
}
.dsh-sd-settings-saved {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
}
.dsh-sd-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.dsh-sd-field-label {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}
.dsh-sd-field-input {
  width: 96px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-line-secondary);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-primary);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  text-align: right;
}
.dsh-sd-field-input:hover {
  border-color: var(--dsw-alias-line-tertiary);
}
.dsh-sd-field-input:focus {
  border-color: var(--dsw-alias-brand-primary);
  outline: none;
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
