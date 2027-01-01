# The call chip window

> **Read this when** you change the small window of a call: when it shows, its size and place, what a click does, or what it does while a transcript runs. **Not for** what the chip says to a person, see [the call chip](../../features/calendar.md#the-call-chip), or how a call is found, see [meeting-recorder.md](../../architecture/meeting-recorder.md).

It is the only window that is not a workspace window.

## The window

- Label `call-chip`, made by Rust (`calendar/alerts_window.rs`) when a view is due
  (`is_chip_due`): always on top, on every Space, no decorations, no taskbar
  entry, never focusable (`is_chip_focusable`), content protected (hidden from
  screen capture), at the place the person dragged it to (`ChipPlace`) or else the
  bottom right corner of the screen under the pointer. It stays hidden until its
  first resize.
- The window is transparent, so the rounded card has no corners behind it.
  `CallChipWindow` sets `data-window="call-chip"` on the page, and `index.html`
  clears the page background for that attribute only. `styles.css` keeps the
  card opaque there under the glass material, because nothing behind another
  app's window can be blurred. The native shadow stays on and
  `refresh_shadow` recomputes it after every resize.
- A click never activates Goodboy. `quiet_window` in `alerts_window.rs` runs
  `platform/quiet_window.rs` on the main thread once the window exists:
  `refuse_activation` sends the private `_setPreventsActivation:` to the window
  when it answers that selector (a macOS without it logs `chip_activates` and
  the window behaves as a plain one), and `join_full_screen` adds the full
  screen auxiliary behavior so the chip also sits over a full screen app. Those
  functions take the Tauri window, hold every `unsafe` call themselves and do
  nothing off the main thread, so `alerts_window.rs` has none. A
  button still gets the first click (`accept_first_mouse`). An action that
  opens Goodboy brings it in front itself with `focusWindow`.
- The whole card drags the window (`data-tauri-drag-region="deep"`), and a
  press on a button never does.
- `calendar_chip_resize { width, height }` sizes the window to the card, 96 to
  448 wide and 32 to 480 high (`chip_size`), and `resized_place` keeps the edge
  nearest to the screen side the window sits on, inside the work area.

## When it shows

- A view is due when it is a decision (`ChipDecision` sent with
  `calendar_chip_show`: the offer, the calendar prompts, the model and notice steps,
  a coming automatic end, a call you left, a lost source, a failure or the saved
  card), or when the recorder needs an indicator and Goodboy's header is not in
  front (`is_indicator_needed`, `header_in_front`: the main window visible, not
  minimized and focused, `is_main_frontmost`, with its header on screen, which
  `calendar_chip_header` reports and a page load forgets). The launcher and the boot
  screen have no header, so the chip shows there. While the header is in front the
  top bar (`NowChip`) holds the transcript state and the pill of a running
  transcript has no window. `calendar_chip_dismiss` closes a decision until a
  different one arrives (a lost source that cleared and came back is a different
  one). It also closes the running indicator, until a decision arrives or the
  capture ends (`is_indicator_closed`, `ChipView::note_state`). The automatic end
  and the notice step cannot be closed (`can_close_chip`). The pill of a running,
  paused or saving transcript is no decision.
- While the recorder needs an indicator, `calendar_chip_hide` does nothing and a
  Rust thread (`alerts_runner.rs`) recreates a destroyed window every two seconds,
  showing the last view `ChipView` kept, unless the person closed it. The same tick
  hides a window that is no longer due and refreshes `canClose`. If five tries in a
  row to open a due chip fail while the header is not in front, Rust stops the
  capture. A chip the person closed is not due, so it never counts as a failed try.
  A hide that is allowed destroys the window. During a capture it keeps the last
  view without its decision, so the chip comes back as the indicator once the header
  goes. `useHeaderPresence` reports no header when `App` unmounts, so the crash
  screen of the root `ErrorBoundary` counts as a route with no header.

## What it reads and what a click does

- `main.tsx` renders only `CallChipWindow` for that label: no store, no database,
  no shell. It reads its `ChipFrame` (`{ view, canClose, isDecisionClosed }`) from
  `calendar_chip_view` and `calendar-chip-view`, and every click goes through
  `calendar_chip_act`. A card whose decision is closed while a capture runs is
  drawn as the pill it carries.
- `calendar_chip_act` runs the recorder actions itself (`recorder` with `start`,
  `pause`, `resume` or `stop`), so a reloaded or closed main window never leaves a
  click dead. The chip has no delete action: `ChipAction` has no variant that
  deletes text, and a `stop-and-delete` kind is refused. It then sends the action to
  the main window as `calendar-chip-action`, which handles the rest (`join`, `hide`,
  `transcribe`, the model buttons, `open-meeting`, `open-settings`, `close-card`).

## The views

- The main window builds every view and turns it into a pill or a card
  (`chipFaceOf`). A recording view comes from the recorder snapshot alone
  (`transcribeViewOf`), fed by `ChipRecorderFeed`, so a reload rebuilds it. The
  saved card leaves after eight seconds (`useChipTranscribe`). The notice text
  comes from `meetings/copy` (`callNoticeOf`) and the chip never carries
  transcript text.
- The offer is a view too. `useCallOffer` in the main window turns a `call-presence`
  family into the `detected` input of `reduceCallChip`, which makes the `offered`
  state, and `callChipViewOf` makes the `offered` view. The window opens through
  `calendar_chip_show` like any view and never takes focus. `useCallChipBridge`
  hides it with the `lapsed` input five minutes after it opened (`chipLeaveOf`).
  Only the main window calls `call_presence_watch`.
- `capabilities/call-chip.json` grants it only event listening and starting a drag
  of its own window.
