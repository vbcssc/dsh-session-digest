/**
 * Copy for the digest page and its tab.
 *
 * The namespace merge travels with the key set, so a module naming
 * `TranslateNS<'sessionDigest'>` needs only this file. Only the two built-in
 * locales exist; an unlisted language falls through to English, which the
 * dictionary chain reaches before the raw key.
 */
import type {} from '@deepseek-ai/dsh-client-ui-slots'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Digest tab, page chrome, and failure copy. */
    sessionDigest: SessionDigestKey
  }
}

/** Dictionary namespace of the digest page. */
export const NS = 'sessionDigest'

/** Simplified Chinese dictionary and key-set source of truth. */
export const zh = {
  'type.label': '会话摘要',
  'guide.title': '会话摘要',
  'guide.description': '在侧栏里生成这场对话的摘要，不打断对话。',
  'page.title': '会话摘要',
  'panel.description': '只读这一场对话，生成过程不写入对话，也不影响下一轮请求。',
  'panel.idle': '点「开始」生成这场对话的摘要。',
  'panel.noSession': '请先打开一场对话。',
  'panel.start': '开始',
  'panel.loading': '正在阅读这对话…',
  'panel.empty': '这场对话还没有内容可以摘要。',
  'panel.copy': '复制',
  'panel.copied': '已复制',
  'panel.rerun': '重新生成',
  'panel.truncated': '输入超出上限，已省略较早的消息。',
  'panel.failed': '摘要失败',
  'panel.saveFailed': '设置保存失败',
  'settings.title': '限制',
  'settings.maxInputChars': '输入上限（字符）',
  'settings.maxOutputTokens': '输出上限（token）',
  'settings.timeoutMs': '时限（毫秒）',
  'settings.saved': '已保存',
  'settings.approxTokens': '≈ {tokens} token',
  'markdown.copy': '复制',
  'markdown.copied': '已复制',
  'markdown.footnotes': '脚注',
} as const

/** Union of every digest copy key. */
export type SessionDigestKey = keyof typeof zh

/** English dictionary, checked against the same key set. */
export const en: Record<SessionDigestKey, string> = {
  'type.label': 'Session digest',
  'guide.title': 'Session digest',
  'guide.description': 'Summarize this conversation in the Sidebar without interrupting it.',
  'page.title': 'Session digest',
  'panel.description': 'Reads this conversation only. Nothing is written to it and the next request is unaffected.',
  'panel.idle': 'Choose Start to summarize this conversation.',
  'panel.noSession': 'Open a conversation first.',
  'panel.start': 'Start',
  'panel.loading': 'Reading the conversation…',
  'panel.empty': 'This conversation has nothing to summarize yet.',
  'panel.copy': 'Copy',
  'panel.copied': 'Copied',
  'panel.rerun': 'Regenerate',
  'panel.truncated': 'The conversation exceeded the input budget, so older messages were elided.',
  'panel.failed': 'Digest failed',
  'panel.saveFailed': 'Could not save the limits',
  'settings.title': 'Limits',
  'settings.maxInputChars': 'Input ceiling (characters)',
  'settings.maxOutputTokens': 'Output budget (tokens)',
  'settings.timeoutMs': 'Deadline (milliseconds)',
  'settings.saved': 'Saved',
  'settings.approxTokens': '≈ {tokens} tokens',
  'markdown.copy': 'Copy',
  'markdown.copied': 'Copied',
  'markdown.footnotes': 'Footnotes',
}
