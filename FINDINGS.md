# Grok web (grok.com) — reverse-engineering notes

Source: REA static analysis of the live grok.com bundle (214 Next.js/Turbopack chunks from
cdn.grok.com, captured 2026-10-17, logged-out session). No source maps are published.
Evidence IDs: bundle `ev_570df394…`, page+scripts `ev_f9b4829a…`, screenshot `ev_762940f1…`.

Legend: **[observed]** = read directly in shipped code. **[inferred]** = my interpretation.
**[unknown]** = not visible from the client.

## 1. Multi-agent ("Heavy") — how the client sees it

### Request
- **[observed]** Chat turns POST to `/rest/app-chat/conversations/new` (first turn) or
  `/rest/app-chat/conversations/{conversationId}/responses` (follow-ups). The response is a
  stream of newline-delimited JSON objects.
- **[observed]** Model modes enum: `fast | auto | expert | heavy` (zod schema). The body carries
  `modeId`, plus `message`, `parentResponseId`, `fileAttachments`, `imageAttachments`,
  `disableSearch`, `disableMemory`, `enableSideBySide`, `sendFinalMetadata`, `disabledConnectorIds`, …
- **[observed]** Tier gating: `heavy` maps to tier `grok:heavy` (SuperGrok Heavy).

### Stream envelope
```jsonc
{ "result": { "response": { /* chunk */ }, "title": {...}? } }   // or { "error": {...} }
```
Chunk fields that the response store reads (`maybeProcessResponseChunk`):
`responseId, token, isThinking, messageTag, messageStepId, rolloutId, toolUsageCardId,
toolUsageCard, webSearchResults, xSearchResults, citedWebSearchResults, uiLayout,
progressReport, finalMetadata, modelResponse, followUpSuggestions, codeExecutionResult, …`

### Agents = "rollouts"
- **[observed]** Every chunk can carry a `rolloutId`. A response is multi-agent iff
  `uiLayout.rolloutIds.length > 0` or any trace step has a `rolloutId`
  (`isMultiAgentResponse`).
- **[observed]** `LEADER_ROLLOUT_ID = "Grok"`. The leader is rendered with a "Leader" label;
  every other rolloutId is an agent name shown with a `PixelAvatar` seeded by that name.
- **[observed]** New rolloutIds get appended to `turn.rolloutIds` the first time they appear.
  Chunk `metadata` = `{ rolloutId, stepId, phaseIndex }`, and the turn tracks `activePhaseIndex`.
  So the run has numbered **phases**.
- **[observed]** Agents talk to each other through a **chatroom tool**: tool card
  `chatroomSend: { args: { message, to } }`; there is also a `wait` tool. The UI renders
  chatroom sends as `{type:"chatroom", agentName: rolloutId, message}` timeline entries.
- **[observed]** The UI only shows the **leader's** thinking/tools inline by default
  (`c(rolloutId) => !rolloutId || rolloutId === "Grok"`). Sub-agent tool calls are grouped
  and attributed to the chatroom message that reported them.
- **[observed]** `messageTag` routes each token:
  `header` → trace header, `thinking` → `summarized_thinking`, `summary` → summary step,
  `tool_usage_card` / `raw_function_result` / `tool_partial_output` → tool cards,
  `thinking_start` / `response_start` → phase changes, `final` → answer text.
  Without a tag: `isThinking ? thinkingTrace += token : message += token`.
- **[observed]** Inline tool XML (`<xai:tool_usage_card>…</xai:tool_usage_card>`) is
  removed from visible text, per rollout.
- **[observed]** Settings has an agent "team" editor (`agents`, `libraryOrder`,
  `multiAgentEnabled`, drag between Library ↔ Team), built on personality presets
  (concise, formal, socratic, tutor, comprehensive). **[inferred]** Users can choose which
  personas sit on the team.

### Orchestration (server-side)
- **[unknown]** How the leader starts agents, the prompts, how many agents run, and how the
  final answer is synthesized all happen on the server. The client only gets the
  per-rollout event stream.
- **[inferred]** The pattern implied by the events: a leader ("Grok") plus N named agents run
  in parallel. They coordinate through a shared chatroom (`chatroomSend` with an optional `to`
  recipient, plus `wait`) across numbered phases, and the leader writes the final answer.

## 2. Layout / design system
- Next.js (App Router) + React, Tailwind (`prose`, `rounded-3xl`, etc.), zustand-style stores.
- Fonts: display font var `--grok-font-display`, body Inter/system, mono Geist Mono / IBM Plex Mono.
- Semantic tokens (light → dark):
  `--surface-base` white → neutral-1000, `--surface-l1/l2/l3/l4` neutral-50/100/150/200 →
  950/900/700/700, `--fg-primary/secondary/tertiary` neutral-1000/500/400 → white/300/400,
  `--border-l1/l2/l3` black 6/10/15% → white 8/14/20%.
- Logged-out home: top bar (logo left; Imagine, Settings, Sign in, Sign up right), centered
  "What should we explore?" heading, a large rounded composer (placeholder "Type / to use
  slash commands", attach "+" bottom-left, model picker "Fast ▾", round send button).
- Palette (HSL): neutral-50 97%, 100 95%, 150 91%, 200 87%, 250 78%, 300 62%, 400 52%,
  500 39%, 600 28%, 700 21%, 800 16%, 900 13%, 950 8%, 1000 2%; white 99%; blue-500 `227 56% 50%`.
- Signed-in shell (shadcn-style sidebar, `--sidebar-width: 16rem`, `--sidebar-width-icon: 3.5rem`,
  main area `w-[calc(100%-var(--sidebar-width))]`):
  - Sidebar on surface-l1: logo + search + collapse toggle; nav Chat (active pill), Imagine,
    Library, Automations; "Projects" section; "Chats" history list (truncated titles);
    bottom: Plugins, user avatar + name.
  - Main: top-right pills ("Grok Bot", "Private"); centered heading; composer ~750px wide,
    radius ~2rem, 1px border-l1; bottom row: "+" attach, model picker ("Fast" ▾), mic, voice button.
- Not captured: Heavy agent-panel UI live (user has no Heavy plan). Rebuilt from components
  instead: PixelAvatar per agent, chatroom messages, "Leader" label.
