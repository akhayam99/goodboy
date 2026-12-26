# Placing the native view

> **Read this when** you change how a tab's view is shown, hidden or moved over
> the app page, the overlay rule or the covers. **Not for** the pane's own
> controls ([pane.md](pane.md)).

A tab's view is a native webview drawn above the app's DOM, so nothing in the
DOM can cover it. One loop places it at a placeholder and hides it under any
overlay.

## Placement

`createNativePlacement` owns show, hide and `set_bounds`; nothing else may
place, show or hide a tab.

1. Every frame, and whenever the view's frame resizes, it measures the
   placeholder (`viewBoundsOf`).
2. It wants the shown tab at that rect, or no tab when the placeholder is
   gone, hidden or covered.
3. It runs one host call at a time toward the latest wanted state, showing the
   new tab before hiding the old one.

The placeholder is in CSS pixels, and app zoom (`shared/lib/zoom.ts`) makes
one CSS pixel `zoom` window points. `viewBoundsOf` multiplies the rect, the
device cap included, by this window's `appliedZoom` and rounds each edge,
never the width, so the view meets the chrome on every side. A zoom, window
or dock resize moves the view on the next frame. After a reload the webview
keeps its zoom and `applyStoredZoom` sets the same factor. WebKit raises
`devicePixelRatio` with the zoom, and `watchTerminalFit` refits the terminal
when the ratio changes.

The native view is a layer of its own, so the pane's CSS clip never reaches it.
The page therefore sits 4px inside the pane on the left, right and bottom, so
the pane's edge stays visible, and at spawn the host rounds the view's four
corners to `--radius-md`.

The `ResizeObserver` watches the view's frame (`BrowserView`), mounted with the
pane, never the placeholder, which mounts only once a tab is shown. A row or
notice that grows the chrome then moves the view at once, even with no frame
running.

### Failure paths

- A live id the host answers `tab-gone` for is dropped, so the next frame
  reopens the row.
- A failed hide stays on the list and is tried again next frame.
- A show the host refused leaves the view in doubt: the host may still show it
  after a data clear. The next overlay, or a close of the pane, hides it anyway.
- A show or a wake refused with `profile-busy` waits for the clear: the loop
  asks again every 400 ms for at most 12 s and says nothing meanwhile.
- The error of a failed placement leaves the bar once the page is shown.
- A wake that answers after the wanted tab changed is never placed or shown. A
  failed wake stops trying that tab until Reload or a new address.
- Closing the pane hides the view. A pane gone mid call or after a failed hide
  retries the hide a few times (`STOP_RETRIES`), since no frame will ask
  again.
- Before ⌘R reloads the window, every owned view is hidden (`hideOwnedViews`,
  capped wait): the reloaded page no longer knows their ids.

## Overlays

An overlay is any element that matches `COVER_SELECTOR`
(`createOverlayWatch.ts`): a menu, a popover, a dialog, Search or run, or any
box marked `data-floating-layer`. While one intersects the placeholder the view
is hidden; elsewhere in the window it stays shown.

A surface moves before the page hides. `placeFloating` reads the shown pages
(`nativeViewRects`) and, when its box would cross one, slides sideways while it
still touches its trigger, or opens on the other side. A right click menu does
the same around the pointer. Only when no place is free does it stay and the
page hides. A page under another page or a dialog is not in the way. A list held
by its field (`AnchoredLayer`, the address suggestions) never moves.

- A popover is measured by the children of `[data-dropdown-portal]`, since the
  wrapper has no height. An element with no area never counts.
- A tooltip (`[role="tooltip"]`) covers too, but stays out of
  `OVERLAY_SELECTOR`, which also gates shortcuts.
- A studio page (`[data-studio-slot]`) counts only for a view under it in the
  sheet; a dock floating over a narrow page keeps its view.
- A floating dock or detail (`[data-panel-over-page]`) and a list rail over the
  page (`[data-rail-over-page]`) hide a view they cross, but not a view inside
  them.

The rules a new floating surface must follow are in `docs/traps.md`.

### Covers

A hidden view leaves a cover (`BrowserCover`) on the subtle surface: favicon,
title, host and one reason line (`coverReasonText.ts`, from
`createOverlayWatch().coverOf`: menu, dialog, tooltip, page or drag). A drag draws no reason line: the favicon and the title stand alone.

Two moves hide every view in the window, so the page is placed once at the end
and not every frame:

- **A drag**: while a `SplitHandle` or a panel head drags (`useDockDrag`,
  value `move`, and a stage cell), the body carries `SPLIT_DRAG_ATTRIBUTE` until release or
  unmount, also through renders mid drag (`splitDragMove`).

Under a cover the host only hides: a hide never sleeps a tab inside the live
cap, and the release place lands before the show, so the page returns at the
new rect without a reload. The cover goes one frame after the host showed the
view (`onShown`), and stays if the show fails.

Toasts sit in the bottom right corner of the window, 16px from the right and
the bottom, over every panel. Calendar notices sit lowest, nearest the corner;
the other toasts stack above them, newest nearest. Only a Browser page's native view paints above
the page, so `toastPlacementOf` decides from the view and the size of the stack,
never from where the toasts sit. The size is the tallest one measured since the
stack opened (`toastHeightsOf`), so a move never changes the next answer:

- No native view under the corner: the corner. A view that holds a cover
  (`data-browser-cover`) or sits in a hidden branch is not a native surface and
  does not count.
- A view under it with room for a whole card and both gutters at its left:
  left of the view.
- No such room (the Browser fills the page): the top right of the window,
  above the view's top edge, at full width. Only as many cards as fit there
  show, the newest last, calendar notices included; the others are not mounted,
  so their timer has not started and nothing is lost. A card with a one-line message is used when only
  that fits.
- Not even one card fits above the view: the stack stays in the corner and marks
  itself `data-toast-cover`, so the overlay watch hides the view under it with
  its usual cover.

The toasts go back to the corner when the view goes away.

A composer under the toast column lifts the stack (`toastLiftOf`), but only a
composer in the lower half of the window with a real height, and only when it
reaches more than 16px into the column. A composer that only grazes the column
leaves the stack in the corner. A composer measured off screen or empty never
lifts the stack.

## Under the hood

- Toast placement: `toastPlacementOf`, `useToastPlacement`, `ToastStack`.
- Corner clip: `apps/desktop/src-tauri/src/platform/web_corners.rs`, called from `spawn_webview`.
- `createNativePlacement.ts`, `hooks/useNativePlacement` and
  `createOverlayWatch.ts`.
- Tests: `placeFloatingBesidePage.test.ts`, `floatingOver.test.tsx` (the question
  of the right click menu), `floating-surfaces-cover-the-page.test.ts` (every
  floating box has a mark), `createNativePlacement.test.ts`, `createOverlayWatch.test.ts`,
  `splitDragCover.test.ts`,
  `keeps_a_page_live_under_a_drag_cover_and_shows_it_at_the_release_place` in
  `registry.rs`, and `BrowserPane/index.test.tsx`.
- Scenes: `browser-pane-cover`, `toast-compact-browser` (side pane) and `toast-compact-browser-page` (full page), light and dark.
