# Shortcuts and keys

> **Read this when** you add or change a keyboard shortcut, a plain key a page answers, an Esc handler, a combo for another system, or which of two surfaces hears a key. **Not for** the stack of Esc layers, see [studios.md](studios.md#one-esc-stack), or the keys as a person reads them, see [features/keyboard.md](../features/keyboard.md).

## One registry

Every shortcut is an entry of `SHORTCUTS` (`shared/keyboard/registry.ts` and the files it
spreads) and runs through the shared dispatcher. Nobody writes a combo by hand outside
it, so no two surfaces can claim the same chord and no shortcut exists without being
listed. A new chord has to fit one of these rules:

- ⌘ does something in the app (plane `app`): ⌘K, ⌘F, ⌘N.
- ⌘⇧ is the bigger or other kind of the same thing (plane `session`): ⇧⌘F searches
  everywhere where ⌘F finds here.
- ⌘⌥ opens a page of this session (plane `lens`).
- ⌃ goes to a place (`PLACE_SHORTCUTS`), and ⌃\` to the Terminal. A place has one key and
  a list of a tool has none.
- A plain key acts on the row under you (plane `pane`).

One action has one key. ⌘K is the way to go anywhere: every global new and go-to is an
entry in Search or run.

### Groups, scopes and rows

- **Group.** Every entry names the task `group` it belongs to. Settings, Keyboard
  shortcuts lists the groups in order.
- **Scope.** An entry that works only in one place carries a `scope`
  (`ShortcutScope`), and the page prints the place. A scope lets two surfaces use the
  same key: J, K, R, S and E mean other things in a list than on the Comments tab. The
  registry test asks combos to be unique inside one scope and never to shadow a global
  one.
- **Family.** Entries that share a `family` (the digits of workspaces, terminal tabs and
  places) render as one row, while the registry keeps one entry per chord. A family is
  only for chords that do the same thing to a different index.

### Plain keys

A plain key (no ⌘, Ctrl or Alt) yields on its own: the dispatcher skips it while a field,
a select or the terminal has focus, while a modal dialog is open, and when something
below already claimed the event. `useLetterHold` rests the letters only (a field closed
in the middle of a sentence): Enter, Esc and the digits still work, so a card of Fido
above the page still hears them. A surface registers its plain keys with `useShortcut`
and an enabled flag, never with its own window listener.

### Per-OS combos

An entry carries `offMacCombo` for other systems where the plain mapping would collide:
Ctrl+T belongs to the shell, Ctrl+L clears a terminal. Off macOS, typing wins over the
lens plane: an AltGr character, or a Ctrl+Alt combo typed into a field or the terminal,
never fires a shortcut. A registry test fails any ⌘⌥ entry without a combo of its own for
the other systems.

### Changed shortcuts

A person's own chords are the local setting `shortcuts.overrides`, by registry id, and
`platformCombo` reads them, so tooltips and hints follow (the `shortcut` prop or
`shortcutGlyphs`). `MENU_BOUND_IDS` and the keys with no modifier stay as they are
(`isRebindable`). The page groups the ids with `shortcutDomainOf`, and `alsoOf` names two
actions that read the same keys.

## Who hears a key

A contextual handler takes precedence over the global handler for the same chord while
its surface is mounted, and unregistering it restores global handling. One that declines
hands the chord back. A waiting voice card (`voiceCard` scope) asks before every other
scoped entry, so Enter confirms the voice step and never runs the row under it. Undo and
Redo yield while a text field, an editable surface or a terminal owns input.

### Keys a focused control owns

Some entries are keys a focused control answers itself and never registers with the
dispatcher. They sit in the registry so the list and the tooltips name them. Each is
declared in `shared/keyboard/testing/localShortcuts.ts` with the file that reads it and a
word that file must still contain.

- `composer.submit` (⌘↵) is the one id behind every composer, editor and the workspace
  switcher; `isSubmitChord` keeps the lenient match that accepts Ctrl as well as ⌘.
- `composer.send` and `composer.newLine` are the two keys `PromptField` reads.
- The list keys (`list.*`): `useListKeys` keeps its own window listener because Enter
  must yield to a focused button, a row button of the list excepted.
- `selection.all` and `review.selectAll` may use ⌘A because they yield to a text field;
  `nav.up` carries `yieldsToText` for the same reason.
- `nav.crumbUp` (Esc) is the last rung of the one Esc ladder
  ([session-rail.md](session-rail.md#esc-is-one-ladder)), named so the shortcuts page
  shows it. The scoped Esc keys (`overlay.close`, `selection.clear`, `agent.stop`) answer
  first, which the registry test allows by name.
- `menu.open` (⇧F10) is matched through `eventMatches`.

Every other id is bound with `useShortcut` or `registerShortcut`. `shortcutsBound.test.ts`
fails on an id with neither, on a local id that something also binds, and on a bound id
the registry does not have. `palette/shortcutsShown.test.tsx` fails on a palette row that
shows a key nothing reads, and on a lens key with no row.

### Keys of a list

- `useListKeys` follows a selected row (Tasks, Notifications). `useRowFocusKeys` moves the
  focus between the rows of a list with no selected row (Chat, Runs, Artifacts,
  Monitoring). The Board reads the same entries inside `useBoardArrowKeys`.
- `useMoveKeys` runs on the Overview column: Enter clicks the verb button of the move in
  front (`data-move-primary`) and declines when it is disabled, and `move.notNow` puts the
  move away with its Undo. Both wait unless `isOverviewShown`.

### Esc that stops an agent

`agent.stop` takes two presses, armed through `useEscapeArm` in the composer of a session
(`useEscapeStop`) and in Chat and Ask. The field yields to a menu, a popover or a hover
surface (`isEscapeTakenAbove`).

### Who hears the numbers and Enter

At any moment one thing hears 1 to 9 and Enter, and `keyOwnerOf`
(`shared/keyboard/keyOwnerOf.ts`) says which, in this order:

1. An open overlay: a popover, a menu, a dialog, or the notes panel from the press on,
   before its code is loaded. A card behind it is deaf. A card inside the top one hears.
2. Fido, while it waits for a pick or a yes (`isFidoAsking`). Enter confirms from anywhere
   on the page, a marked choice of another card included. A text field keeps its keys, and
   a focused button is pressed by its own Enter.
3. The card in view: a question, a request to allow or a Lead's plan, on Home, on the
   Overview and in the chat. In a chat the empty message box marks an answer of a
   permission or a plan. For a question a number there is text, since one press sends.

A card asks `hearsKeys` with its own element before it reads a key. The decision desk does
it for every card on it. Under an overlay Home also takes no focus, and `homeDeck.card`
gives no card, so an answer said to Fido can't reach the agent behind it.

A chat with no message box, such as the drawer of a resolver, shows every open question at
once. The question that has the focus hears the key: a card presses the desk with its own
id (`desk.press({ id })`), and each card counts its own 800 ms in view. A key with no id
goes to the first card of the desk.

When the last overlay closes, the card on Home or on the Overview, or the open question of
a chat, hears the numbers without taking the focus, so Esc still gives it back to the
button that opened the panel. It hears them 800 ms after the close, from that button or
with the focus on nothing (`useKeysGivenBack`). Enter on the button presses the button. A
text field, another control, Tab or a click ends it. If two cards on the page could hear
that number, such as two chats side by side, none does until one has the focus.

A card of the app that arrives by itself (an update) and a list in Fido's chat are not
overlays here (`topOverlayOf`). `one-thing-hears-the-numbers.test.ts` fails on a file that
reads a number key, or a card of a request that reads Enter, and doesn't ask.

## Find and Search

⌘F (`find.view`) finds in the view you are in, and ⇧⌘F (`search.open`) searches
everything. One handler owns ⌘F (`useFindShortcut`): a focused terminal keeps it for its
scrollback, a surface with its own find bar claims it with `useFindClaim` (the Browser
pane while it holds the keyboard), and with no claim it opens the page's find bar
([search.md](../search.md#find-in-the-view)).

## Close and focus keys

⌘W (`app.close`) closes one level and never quits the app (⌘Q quits). On macOS the File
menu owns the chord and `useMenuCommands` replays it as the registry shortcut, so the same
dispatcher runs the press.

Each press closes one level: a popover or dialog, then the terminal tab (a running process
asks first), then the open drawer, then a studio, then the session view up one page, and
on its first page the session itself, which closes to Home. It closes what you see: under
a studio the session drawer is parked, so the studio closes first and the drawer comes
back with the session. Home and the Board do nothing. `terminal.closeTab` is the scoped
entry that declines when a popover is open or no tab is selected, so `app.close` takes the
press.

⌘⇧W (`slot.close`) closes the focused panel of the frame (`closeSlot` reads
`focusedShellPanelOf`): a tool of the grid or the detail. With the page focused it closes
the top of the side slot and nothing else: the other half of the pair stays shown, and
with no drawer shown it does nothing. On macOS the File menu owns the chord, so the press
reaches the app even when a terminal or a web page has the keyboard.

F6 and ⇧F6 (`panel.focusNext`, `panel.focusPrevious`) move the focus through page, detail
and the grid's panels and back to the page (`stepPanelFocus`).

## One new

⌘N is a new session (`session.new`) wherever you are, and a new workspace
(`home.newWorkspace`) on the first page, where none is open. A new chat has ⇧⌘N, a
terminal tab ⌘T. New in this session and New question are buttons with no key.

## Reload

Reload (`view.reload`, ⌘R) reloads where you are: `reloadWhereYouAre` picks one surface
registered with `useReloadSurface`, first match wins:

1. a surface with a native view (the Browser pane) while the window page has no focus,
   because the keyboard is in its webview and the key reached the page through the menu
   bar;
2. the surface that holds the last click or focus;
3. the main surface on screen (the session or a page such as Mail);
4. with none, nothing happens.

Reload Goodboy is the only window reload and has no key. It is a View menu row
(`menu.reloadApp`) that sends `goodboy:reload-app`. With the Browser holding the keyboard
it reloads the tab without cache, as Shift-click on Reload does.

## Undo

⌘Z (`app.undo`) restores the last undoable operation in stack order
([undo-and-toasts.md](undo-and-toasts.md#undo-operations)). **Not now** on a Next
suggestion and the drop of a shell tab are such operations and add no chord of their own.

On the Commits page, ⌘Z undoes the latest local edit and ⌘⇧Z redoes it. Leaving the page
clears the edit stack and releases the handlers; its Git backup refs remain. Busy edits
consume neither a new operation nor a queued undo.

## A shortcut is taught where it is used

A control that has one shows it: as a pill on hover in dense rows, and as a glyph in
parentheses in tooltips. Where the row is too tight, the tooltip is the only place it
shows.

## Esc never leaves full screen on macOS

A full-screen window keeps its Space when Esc goes unhandled. The web layer still gets
every Escape keydown first, so popovers, the palette, drawers, studios and inline edits
close or cancel as usual; only the leftover key stops before AppKit.

1. `useKeepFullScreenOnEscape` arms a last window listener on every Escape keydown,
   after every in-app handler, and prevents the default so WebKit never hands the
   key back to the window.
2. As a second layer the window class (`src-tauri/src/fullscreen_escape.rs`) replaces
   `cancelOperation:`, `keyDown:` and `toggleFullScreen:`, keeping any original
   implementation for other keys, and drops an Esc in full screen.
