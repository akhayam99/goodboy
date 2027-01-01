# Chat view

> **Read this when** you change how a turn reads in the chat: the reading
> order, the turn footer or how the chat scrolls. **Not for** how live text is
> paced ([text-reveal.md](text-reveal.md)) or how `Markdown` lays out a body
> ([../../packages/ui/DESIGN-SYSTEM.md](../../packages/ui/DESIGN-SYSTEM.md),
> Markdown blocks).

## Reading order

An agent turn reads in one order: outcome line, artifact cards, next action,
chips, then notes folded away. `features/chat/readingOrder/` owns it, and
`readingBudgets.ts` holds every budget (outcome 100 characters, 3 artifact
cards, 4 chips, an answer clamped at 12 lines).

### Folding

`readingOrderOf` is pure. It splits the rows into turns at each `user_text`,
`handoff`, `oq_answer` and `auto_delivery` row. In a finished turn the last
`assistant_text` is the answer (`answerClampLines`). The earlier ones become
one closed **Earlier in this reply, N lines** line (`ReadingNotes`) in place of
the first of them; the others draw nothing.

- A text with a control marker is never folded.
- A turn with a text of the active run is live and untouched, so the reveal
  types it whole.
- A turn with an `error` item keeps its notes open.
- A live reply that ends is never folded under the reader's eyes.
  `useReadingOrder` keeps it open (`unfoldedKeys`) until every held text has
  scrolled above the top of the viewport (`scrollerRef` of `ChatView`), or on
  error.

### The first message and the renderer

The first message of an agent keeps one shape whether or not an answer exists.
While an agent is still named by its role, the page title is the role and the first
line of its brief (`agentPageTitleOf`). A named agent shows its name. A double click
renames either, and the whole brief is the first message of the chat.

`ReadingOrderMessage` is the only place agent prose reaches `Markdown`. It
draws the optional `OutcomeLine`, the text, then the chips with **+N** past 4.

- Only prose is clamped with **Show more**. A message with a fenced block or a
  table never is (`hasUnclampableBlock`).
- `AssistantText` is a thin caller with no copy row. **Copy** is a
  `row-actions` button at the message root's top right (`group/row`), shown on
  hover and focus, and always in the context menu (`message.copy`).
- `AssistantText` reads `parseOutcomeLine` from the raw text, before the
  markers are stripped, and passes a neutral `outcome` once the message is
  complete and revealed.
- `DelegationResult` uses the same pieces without the message renderer:
  `OutcomeLine`, chips (`DelegationResultChips`, same budget) and `ReadingNotes`,
  never a stack of rows.
- A Lead message (`LeadVoiceContext`, set by `AgentDetailPane` for an Auto root)
  draws as plain prose (`text-prose`, like every agent message) at the card's left edge with no outcome heading.
- A bare `https://` address on a line of its own is a link when it is not an
  attachment of the tool host, and an address inside a sentence is a link too,
  without its trailing `.,;:)!?` (`parseInline`, `AttachmentMedia`).

`TranscriptRows` groups its rows into one `<li data-turn>` per turn
(`splitTurns`). The parent list owns the 32px turn gap and each turn list the
16px block gap (`PANE_RHYTHM.transcript`), and a row that draws nothing takes
no gap (`li:empty` is hidden). A turn whose rows all draw nothing (an agent
delivery the page does not show) is hidden too, so it pays no 32px turn gap. A day chip or a New divider opens
its turn, and the thinking tail joins the last turn.

### A finished row is drawn once

A new word of the reply draws its own row and no other. `TranscriptCard` is
memoized, so every function and object it receives keeps its identity while
events arrive: `useRetryRun` reads the newest events from a ref and never lists
them as a dependency. `rowsByDeliveryOf` looks a delivery up by its outbox id
instead of scanning the chat for each row, and `isBlankTextItem` reads the text
of an item once. React does not even visit a finished turn: `conversationRows`
hands back the same rows for it, and `keptElementsOf` the same element, as long as
every prop is equal. `rowDraws.test.tsx` counts the rows drawn while ten words
arrive, and `rowsByDeliveryOf.test.ts` counts the reads of a long chat.

## Turn footer

A `TurnFooter` (`features/chat/components/TurnFooter/`) renders on its own row
under the run's last assistant message. `usage` items stay out of the
operations cluster (`ABSORBED_KINDS` in `cluster-operations.ts` holds only the
permission events). One `usage` item merges every `usage` event of a `runId`
(`sumUsage`), because OpenCode reports several `step-finish` events per run.

### Numbers

`useTurnFooter` reads its numbers from the store, not from the item:

- Tokens, context size and cost: `sessionTelemetry[sessionId]` summed for the
  item's `runId`.
- Provider, model, effort and route: `runRouting[agentId][runId]`, which
  `listAgentTurnSpanRoutes` seeds from persisted spans on reload. The route is
  the name of how the run was paid for (`runRouteOf`): `Sign in`, a key's
  display name or a gateway's name, never a key value. A run from before the
  column has none, and the hover leaves it out.
- Until telemetry lands (it can lag one store write), the item's own
  `ProviderUsage` numbers, with no provider or model.
- A cost of exactly zero hides the cost entry: zero usually means unknown.
- A Copilot turn has no dollar price. The footer reads `premiumRequests` from
  the item's own usage (telemetry has no column for it) and shows "N premium
  requests" in place of the cost (`premiumRequestsLabelOf`).

`usageFigures` and `usageDetailRows` (`chat/utils/`) are the only places the
detail numbers are computed, used by `TurnFooter`. A
row with nothing to show renders a dash and a screen-reader reason, never a
blank.

### Outcome and duration

`turnFootersFor` (`utils/turnOutcome.ts`) derives per run with a `usage` item:

- `outcome`: `done`; `stopped` once a later run is active or the turn ended
  with no `done` or `error` for it; `failed` once an `error` lands for it.
- `startedAt`: the earliest timestamp any item of that `runId` carries, else
  the `usage` item's own `at`.

Duration is `startedAt` to the `usage` item's `at`, so a text-only turn
measures only from its usage event. `ChatView` computes this once per render.

### The line and the detail

The line (`TurnFooterSummary`) carries `AttributionLine` (provider mark, model
and duration, from `attributionOf`) and premium requests. Every footer names its
model; the effort and the route are in the line's hover, and nothing hides a repeat.

- A footer draws only under a turn that shows something. A turn whose text was
  folded into a group of agents, only ran tools or wrote only control markers has
  no body, so its footer is not drawn (`bodylessUsageKeysOf`, read by
  `TranscriptRows`) and the next turn with a body keeps its own. A text that is
  blank after the markers are stripped draws no row at all
  (`isAssistantTextBlank`, applied in `placedRowsOf`). A `stopped` or `failed`
  footer stays, and the changes card of the turn stays with it. It holds for
  stored messages of any age, because it reads the rows, not the data.

- A `stopped` or `failed` footer shows its `WorkNode` glyph and a token count,
  never the full stats line.
- A `done` footer's glyph is the provider's. Clicking it (or `ⓘ`) opens
  `TurnFooterDetail`, an `AnchoredPopover` with tokens, cache share and context
  window.
- The detail's `useDropdown` sets `width: 'w-max'` and
  `maxWidth: USAGE_CARD_MAX_WIDTH`. Without a `width` the dropdown takes the
  narrow trigger's width and the `Popover` surface (`overflow-x-hidden`) clips
  the value column.

## Chat scroll

The chat scrolls inside the `ScrollFade` viewport of `ChatView`.
`useScrollAnchor` and `useScrollPin` share it, and only one of them writes
`scrollTop` at a time.

### The anchor

`useScrollAnchor` keeps the line under the reader in place, because WKWebView
and WebKitGTK have no CSS scroll anchoring
([../traps/scroll.md](../traps/scroll.md#scroll-anchoring-in-the-webview)).

1. On every scroll it picks the first row whose bottom is below the top edge
   (`pickAnchor`, a binary search) and keeps its offset.
2. A ResizeObserver on every row and the content runs after layout and before
   paint.
3. When the anchor moved, `anchorShift` adds the difference to `scrollTop` in
   that frame.
4. While a wheel, touch or scroll event is under 120 ms old, the shift is
   queued, not written: a write during trackpad momentum makes the web view
   cancel the inertia. The queued sum is written once, 120 ms after the last
   event. The hook's own write never counts as a gesture.

`ChatView` also tracks the viewport top (`isTopTracked`), so a box above the
transcript that grows, such as the run glance line's settings, leaves the text
where it was.

The anchor stands down while `useScrollPin` holds the view (`isHolding`),
during a drag or a click on the thumb track, and after `suspend()`. Every
programmatic smooth scroll calls `suspend()` first. It anchors again 150 ms
after the last scroll of such a move, or at the next wheel, touch, key or
pointer press.

### Pinned to the bottom

`useScrollPin` follows the latest line only while the reader is within 32 px of
the bottom. The first wheel, touch, pointer or key event stops its settle loop,
and a reader who scrolled up is never pulled down by new rows; "Scroll to
latest" pins again. Two watchers on the content run the same follow step: a
`ResizeObserver`, so text that grows frame by frame stays in view, and
`createSwapWatch`, in the task that added or took away rows, so a card never
waits for the next frame to be back in its place.

### A revealing answer

While a row carries `data-reveal-answer`, the follow stops at the answer's top:

1. The view follows until the answer top is 56 px under the view top (clear
   of the 48 px fade), then holds, and "Scroll to latest" shows.
2. When the written text reaches the bottom of the view, `onRevealOverflow`
   finishes the reveal (`revealPacer.flush`).
3. When the reveal ends the view stays where it is.

A reader who scrolls ends the hold. "Scroll to latest", or a scroll to the
bottom, follows the bottom again until the reveal ends.

### A sent message

A sent message moves to 40 px under the view top, or to the scroller's top
padding when that is larger, and the reply grows downward from it. Content starts at the top and grows
down; it is never piled against the composer. Under a
pinned header the padding includes `--reveal-inset`, and `anchorTopOf` reads
it, so the message rests below the header. One case moves nothing: a
message sent before the card that is open, drawn while the chat is at its end
(`isSentBeforeAsk`).

- `ChatView` passes `anchorKey`, the send time (`at`) of the last `user_text`
  or `handoff` (`anchorKeyOf`), only once the transcript is loaded. The first
  key after an agent opens is never anchored, so opening a session lands on the
  bottom.
- A later send time anchors the `[data-turn]` of that message (`sentTurnRef`,
  `applyFollow`, held through `isHolding`), also when an agent reports back and
  opens a new turn below it, until the reader's first scroll, but only for a send from this
  window. `sendAgentMessage` and `sendQueuedNow` (the composer, a queued
  row's Send now) mark the agent (`ownSends.mark`), a failed send drops the
  mark, and the anchor claims the mark once, within 30 s. A
  handoff, a queued delivery, a message from another window or from the Lead,
  and a reply never move a reader who scrolled up: they show **Scroll to
  latest**. The reader is then pinned only on reaching the bottom again. When
  the first key was null, the send must be later than the moment the view
  opened.
- The key is never an item key. A read of the transcript from the database
  (the full read after the first 50 events, `refreshAgentAsks`) once shifted
  every index key, re-anchored and pulled a reader who had scrolled up back
  to the last turn.
- `[data-transcript-tail]` is the one floor, 60 px (`TRANSCRIPT_FLOOR_PX`)
  under the last line. After a send it gets a spacer,
  `clientHeight - anchor line - (sent turn to the end) - 60`, never below zero, which
  shrinks as the reply grows. A different agent resets it.

### Scroll to latest and the New divider

`JumpToLatest` is mounted all the time. It shows when the content (not the
spacer) ends 32 px or more under the view (`isBehind`). At the bottom, or while
the line over the box or a question pill shows, it is `inert`, `aria-hidden` and transparent, and it
fades in instead of mounting, so it never pops in during streaming.

**New** (`NewRowsDivider`) marks the first unseen row of an agent with an
unread reply. `selectAgent` keeps the previous `lastViewedAt` in
`agentUnseenSince` before it stamps the agent viewed (`unseenBoundariesOf`),
and drops it when another agent is selected. `firstUnseenRowKeyOf` places the
divider only when a later dated row exists. An agent never viewed has no
divider.

### Row heights

Every row is laid out at its real height from the moment it mounts. No row
is `content-visibility: auto`: a skipped row grew from its estimate to its real
height when it first came near the view, so scrolling up moved the text under
the reader, and the anchor's queued fix snapped it back 120 ms after the
gesture. `ClampedText` decides **Show all** before paint. The day divider key
is the day plus its opening row's key, never the index.

### Row keys

A row keeps its key across reads. An item key is the event's own identity
(`eventStampOf`): its run and time, plus a count when the same kind repeats at
the same time, never its place in the list. Only an event that starts a row
takes a stamp, so the deltas of one reply add no count. The database reads carry no event
ids, so the stamp is built from what every read has. A turn's `li` takes the
key of its first row (`turnKeyOf`). Going from the first 50 events to the full
transcript keeps every row mounted. The first `user_text` of a partial page
reads as a handoff until the full read, so that one row may remount.

### Renders while scrolling

A scroll re-renders no row. `useScrollPin` keeps `pinned` and `isBehind` in
refs and sets state only when one flips, and `onScroll` is one stable callback.
`ChatView` passes `TranscriptRows` stable callbacks, so each `TranscriptCard`
memo holds when `ChatView` renders for a flip.

## Tests and scenes

- `reading-order.test.ts` counts `<Markdown` in `features/chat` and
  `features/auto` outside `readingOrder/` against
  `reading-order.baseline.json`; the count only falls.
- The scroll tests prove the decisions (`pickAnchor`, `anchorShift`, the hook
  on a fake layout) and the wiring, since jsdom has no layout.
- `ChatView/index.scroll.test.tsx` runs `ChatView` on the real store: a reader
  who scrolled up stays put when the transcript is read again or a reply
  streams in, no row renders during a scroll, and a scroll to the top commits
  nothing. It counts row renders by walking the committed fiber tree inside a
  `<Profiler>`, with no module mock beyond the Tauri boundary. It also proves
  that a send from this window anchors, a handoff or a queued delivery leaves
  a reader who scrolled up in place, and the full read after the first page
  keeps the same row elements.
- `pnpm validate:scenes --only reading-hold` fails when opening Settings moves
  the text under the reader by more than a pixel.
- The `transcript-long` scene is the manual check: scroll up slowly and with a
  flick, and drag the thumb; the line under the pointer never moves.
