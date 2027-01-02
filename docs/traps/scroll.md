# Traps in scrolling and the text reveal

> **Read this when** you change a long scroller, the diff body height, the chat
> scroll pin or the word-by-word text reveal. **Not for** other window and
> drawer traps ([ui.md](ui.md)) or motion tokens
> ([../../packages/ui/DESIGN-SYSTEM.md](../../packages/ui/DESIGN-SYSTEM.md)).

## Scroll anchoring

### Scroll anchoring in the webview

`overflow-anchor: auto` does nothing in WKWebView or WebKitGTK, where WebKit
keeps CSS scroll anchoring behind a flag. A long scroller whose rows change
height above the reader (`content-visibility` rows, late images, rows inserted
above) needs `useScrollAnchor` (`shared/hooks/useScrollAnchor`); today the chat
transcript, the diff and the session log. Never add the CSS property back: the
hook sets `overflow-anchor: none`, because Chromium-based WebView2 on Windows
would compensate twice.

- A new smooth `scrollTo` or `scrollIntoView` there calls the hook's `suspend()`
  first, or the first compensation cancels it halfway.
- A settle loop that snaps the view (the diff's `anchorTo`, the chat's bottom
  pin, the reveal hold) passes `shouldHold`, or the two fight for `scrollTop`.
  In the chat that is `isHolding` from `useScrollPin`, so one of them owns
  `scrollTop` at any moment.
- Never write `scrollTop` from a second hook next to it. A write while a fling
  is live cancels the momentum, so the hook queues shifts until the scroll
  idles.
- An answer growing below the reader does not move the anchor row's top, so the
  hook shifts nothing.

Row estimates still matter: the content stays still, but each estimate error
changes `scrollHeight`, and the overlay thumb resizes and slides.

### Diff file body height

Each `DiffFile` body is `content-visibility: auto` with
`contain-intrinsic-size: auto <estimate>px` from
`features/diff/lib/bodyEstimatePx` (rows x 20 px, hunk and gap rows 28 px). A
fixed 480 px made the diff jump when a body above the viewport first rendered
(scrolling up, a tree jump). Tune the constants in `bodyEstimatePx`, never a
per-file class.

Wrapped lines and threads still miss the estimate, so `DiffView` also runs
`useScrollAnchor` on its file cards, held while `anchorTo` snaps a picked file
to the top. jsdom has no layout, so the test pins the estimate; the real check
is a long multi-file diff scene, scrolled up.

## The chat scroll pin

### The reveal hold in the chat scroll

`useScrollPin` finds a revealing answer by `[data-reveal-answer]` and tracks the
hold in refs (`isAnchoredRef`, `isLockedRef`, `ownTopRef`), not state. Three
things break it:

- A scroll write outside `applyFollow` reads as the reader's, since `onScroll`
  tells them apart by `ownTopRef`; assign `scrollTop` nowhere else in the pin.
- Reaching the bottom during a reveal sets the lock, which clears only once no
  revealing answer is in the DOM; without it the follow pulls the view back to
  the answer top.
- A row must clear `data-reveal-answer` when its reveal ends, or the hold never
  lets go: derive it from `isRevealing`.

### A reader's upward move unpins at once

`onScroll` reads a move within 2 px of `ownTopRef` as the follow's own, so a
trackpad's first 1 px steps were swallowed while streaming and the follow pulled
the view back. A reader gesture now stays the reader's for its whole length:

- `onUserScroll` (wheel, touch, key, on the chat host) holds until input and
  scroll go quiet for `GESTURE_IDLE_MS`.
- `onPointerDown` holds from a press on the scrollbar or overlay thumb until
  `pointerup` or `pointercancel`; a press on a row is no scroll gesture.
- During a gesture `applyFollow` writes nothing, and an upward scroll unpins
  before the own-move test.

`pinned` changes only through `writePinned`, on reader movement, never content
size: up unpins, coming down to the bottom repins. Landing at the bottom because
content shrank (a collapsing tool card clamps `scrollTop`) keeps the pin. A
gesture's end unpins on a move up not yet reported, then follows if still
pinned, and growth during a hold is followed when it ends. A new input path
feeds `onUserScroll` or `onPointerDown`.

### The engine moves the view up too

WebKit, the engine of the app on a Mac, reports a scroll the reader never made:
when rows are swapped it lowers `scrollTop` for the shorter content, and tells
the page once the content has grown again, at times to the very same height. The
pin read that as the reader going up and stopped following, so a plan to approve
landed below the screen. An upward move with no gesture behind it, while the
content height changed or rows were swapped in the last frame
(`createSwapWatch`), is now the engine's: `onScroll` follows again
(`isLayoutMove`). A pointer pressed on text is the exception: it may drag a
selection past the top edge, so a move up stays the reader's until the release.
The same walk in Chrome kept its place, so check a change here in WebKit or in
the unit test.

So a jump the app makes to an earlier row goes through `jumpToChatRow`, which
lets go of the end first. Without it a height change halfway through the jump
pulls the view back to the end. The first frames of a smooth jump are still
within 32 px of the end, so once released the pin comes back only on a move
down. A fake scroller that jumps in one step cannot show this:
`apps/desktop/e2e/flows/chatScroll.spec.ts` does.

The browser also lowers `scrollTop` when a group of agents folds above your own
message. That is not the reader either: `onScroll` keeps the message in place.
It once let go there, and the next plan slid down 33 px when the Lead's sentence
arrived above it.

### An open ask keeps its place

A card you can press must not move by itself. A question once slid one line down
0.8 s after it landed, and a press meant for the second answer would have sent
the first.

One rule holds for everything that arrives late, above or below: while something
asks, the chat keeps the open card at the same height on the screen
(`createCardHold`, run by `applyFollow` in `useScrollPin`). It takes the place
of the card once it has landed, or where your own scroll left it, and puts it
back in the same task as the change (`createSwapWatch`), before paint and before
a press can be measured.

- What arrives above goes up. What arrives below takes the free room under the
  last line, and past that it goes under the fold with the arrow to the latest.
  What goes away leaves its room in the tail.
- The card moves only when its end would go under the fold, and only as far as
  needed. A card taller than the view keeps its end there, where its buttons are.
- During your own scroll the tail keeps its height. Taking the room back then
  would move the card under your fingers.
- A new line, card or button in the chat needs nothing of its own. Put it in the
  chat (`data-chat-tail`), not between the chat and the message box: there it
  takes height from the view. `ToolNeedPlace` does this when a tool card comes
  while something asks.
- The sentence above the card is written out at once (`useRevealedMarkdown`,
  when `DecisionListContext` counts an ask).
- A message you sent before the card opened does not pull the view to itself
  when it is drawn after the card (`isSentBeforeAsk`). One you send while the
  card is open still does.

`apps/desktop/e2e/demo/still.spec.ts` watches the card in both engines, after
every change of the page and not only once per frame.

Below that is a net, `createPlaceWatch`: a pointer press counts only if the
control was in the same place, within 4 px, for the last 300 ms. If not, it does
nothing and the card dims for a moment (`PRESS_AGAIN`). A flush control draws
its press area wider than its box, and a press on that edge counts when the
control has not moved. The first refusal is remembered for 3 s: a press on the
same control counts once 300 ms have passed since it, so a page that never stops
moving cannot lock you out, however fast you press. A parent that notes the
press uses `onClick`, not `onClickCapture`, or it notes a refused one too. The
keyboard is never held back, and neither is a press right after your own scroll.
`DecisionAsk` has it, so has `usePressGuard`, and any other card with a
consequence goes in `StillPress`.

### A scroll decision never keys on an item key

Transcript item keys carry the event index (`user-12`), and every read of the
transcript from the database (the full read after the first 50 events,
`refreshAgentAsks`) can shift them. The send anchor keyed on the last user
item's key, so an idle read pulled a reader who had scrolled up back to the last
turn, then jittered while the anchor re-applied. Key anything that moves the
view on the message's own time (`anchorKeyOf` returns `at`) and act only on a
later one.

### Only the reader's own send moves the view

A later send time alone is not a reason to move a reader who scrolled up: a
handoff, a queued delivery, another window or the Lead also write `user_text`.
The anchor fires only when it claims the mark that `sendAgentMessage` or
`sendQueuedNow` set in this window (`ownSends`), and a send that is not
delivered now (failed, held, refused or left in the queue) drops it. A new send
path from the composer marks the agent too, or it lands without moving the view.

### A row key is never an index

An index key (`text-12`) changes when the full read adds older events in front,
so React remounts every row: new DOM, lost measurements, a height pass under the
reader. Build a key from the event itself (`eventStampOf`: run, time, kind and a
repeat count) and give a list wrapper the key of its first child (`turnKeyOf`).

### No lazy rows in the chat

A `content-visibility: auto` row grows from its estimate to its real height when
it first renders. Above the reader that moves the text mid gesture, and
`useScrollAnchor` may only fix it once the gesture idles, so the reader sees a
jump and a snap back. Chat rows have no `content-visibility`; the diff and the
session log keep it with their own estimates.

### A scroll handler sets no state that did not change

`onScroll` in `useScrollPin` sets state only when `pinned` or `isBehind` flips.
Any `ChatView` render rebuilds `TranscriptRows`, so a new inline callback prop
there re-renders every `TranscriptCard`; pass stable callbacks.

## The text reveal

### Live mark for the text reveal

Only text read through `readTurnStream` in this window animates, and
`liveTextRegistry.mark` is called there only: `appendTurnEvent` and
`bufferTurnEvent` also run for a reload re-attach replay, which would then
reveal word by word. The mark is keyed by run id, since stored events have no
item key. A host decides at mount; a text not live then grows live only when the
registry is live again, and the 1.5 s lag cap in `revealNumbers.ts` makes a
later host show it whole.

### A fresh span is cloned with its children spread

`freshenNode` clones the last block with
`cloneElement(node, undefined, ...children)`; passing the array as one child
makes React ask for keys and the console guard fails. A fresh span's key is leaf
index plus piece start, so it keeps its fade only while it stays in the same
parent.

### A fading row's piece outlives its delay

A fresh span lives only while its block is last and its piece alive. A table row
fades with a delay, so `pieceLifetimeMs` adds the stagger to the fade and the
pacer holds the next words that long. Change the stagger or row cap in
`revealNumbers.ts` only: a delay past the piece lifetime shows the row at full
opacity before it fades.
