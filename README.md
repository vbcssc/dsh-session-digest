# dsh-session-digest

English | [中文](README.zh.md)

A standalone dsh plugin that summarizes the current conversation in the right Sidebar, without interrupting it.

## Summary

The digest is a **right-Sidebar tab**, reached from **More tools** in the Sidebar. It opens on its **Start** button; choosing Start requests the summary of the current conversation and streams it into the tab. A finished digest carries a **Copy** control.

The Sidebar is a sibling of the conversation rather than part of the composer, so reading a digest never competes with the input row, and opening the tab and requesting a digest are deliberately separate — an opened tab costs nothing until you start one.

## What it does and does not touch

The digest is a **read-only side view**. These are guarantees, not intentions:

- **Nothing is written to the session log.** The Host asks the model through `ctx.llm.stream()` with no `sessionId`, which keeps the request out of the session entirely — the same out-of-band path a Session-title request takes.
- **The next request is unchanged.** Because no event is appended, the digest cannot appear in the conversation model's history.
- **The running turn is untouched.** A digest while the agent is working reads the events committed so far and neither steers nor cancels the turn.
- **Switching Session drops the old summary.** A digest describes one conversation, so the tab does not carry the previous conversation's text into the next one.

What the model receives is the derived conversation — user and assistant text plus a one-line marker per tool call, with each tool output truncated and reasoning blocks omitted. When the conversation exceeds the input budget, the **oldest** messages are dropped and the page says so, so a partial summary is never presented as a complete one.

## Install

The plugin is installed into a profile as a linked package:

```sh
dsh plugin --profile <profile> add "link:/absolute/path/to/dsh-session-digest"
```

The profile records the dependency and appends the package to `dsh.profile.bundles`, so the next launch composes its Host row from `cordis.patch.yml` and its browser row from `dsh.client`.

Build before installing, because the Host serves `lib/client.js` rather than sources:

```sh
pnpm install
pnpm run build
```

## Configuration

Every field is optional; the defaults suit a general conversation.

**The first three fields are editable in the Sidebar pane itself.** Opening Session digest shows a Limits section; a field saves on blur or Enter, and the values live on the Host, so they survive a browser or Host restart. The pane's values win over the deployment defaults below: the digest runs with exactly what the pane displays. The config file keeps the deployment defaults and the fixed `provider` / `model` route.

| Field | Default | Meaning |
|---|---|---|
| `maxInputChars` | `48000` | Character ceiling for the transcript. Older messages are elided first. |
| `maxOutputTokens` | `8000` | Output-token cap for one digest request. A reasoning model spends this budget on its reasoning before writing any answer, so the cap has to cover both. |
| `timeoutMs` | `90000` | End-to-end deadline for one request. |
| `provider` | — | Explicit provider route; supply together with `model`. |
| `model` | — | Explicit model id; supply together with `provider`. |
| `systemPrompt` | built-in | Replacement instruction for the digest request. |

The three pane fields have floors (`1000` characters, `64` tokens, `1000` milliseconds). A lower value is raised to its floor and written back into the input, so a field never shows a value the Host would not use.

The input ceiling is split `60%` conversation and `40%` tool output: a coding Session ends on command output, and pure recency would let that output consume the ceiling and drop the exchange the reader asked about. One tool output is additionally capped at `240` characters.

With neither `provider` nor `model` set, the digest reuses the route the Session already requested, then the route its Agent is configured with, and finally the first provider that advertises a model — a provider with an empty model list is skipped, because selecting it fails the request with `model_not_found`. Set both explicitly when the digest should run on a cheaper model than the conversation:

```yaml
- id: session-digest
  name: dsh-session-digest
  config:
    provider: deepseek
    model: deepseek-chat
```

## How it is built

The two halves meet at exactly one seam: a `connection.fetch` route.

- **Host** (`src/index.ts`) registers `POST /api/session-digest/stream`. It resolves the Session, renders the transcript, asks the model for a summary, and streams the text back as plain text. The `x-digest-elided` response header reports how many messages were dropped.
- **Browser** (`src/client/`) declares a right-Sidebar tab type through `ctx.sidebarRightTabs.register`, registers the page body into the keyed `sidebar.right.pane.tab` seat, renders the summary with `MarkdownText`, and reads the stream with `fetch`.

Because the browser sends only a `sessionId`, no conversation text crosses the wire, and the transcript is assembled once, on the Host, from the authoritative event log.

## Development

```sh
pnpm run build   # build both halves
pnpm test        # unit tests
pnpm run check   # smoke-check the browser bundle contract
```

`tsdown.config.ts` builds two artifacts with different contracts: the Host half is ESM with its runtime dependencies externalized, and the browser half is a `window.__ModuleLoader__` closure that externalizes only the shell's baseline modules (`react`, `react/jsx-runtime`, `@deepseek-ai/dsh-client-ui-primitives`).

## Known limitations

- **The Session must be loaded on the Host.** A digest for a Session that no project has open returns `404` with a message rather than loading it from disk.
- **Elision is by message, not by range.** The oldest whole messages are dropped; a single message larger than the budget is kept intact rather than truncated.
- **The digest is not cached.** Reopening regenerates it, which costs one model request each time.
- **Copy is English and Chinese only.** Other locales fall back to the English text.

## License

MIT
