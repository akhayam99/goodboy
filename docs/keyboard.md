# Keyboard routing

> **Read this when** adding a contextual keyboard action or changing which
> operation owns a chord. **Not for** the user-facing shortcut overview
> ([features/keyboard.md](features/keyboard.md)).

Every chord is an entry of the shortcut registry (`shared/keyboard/registry.ts`,
with the window keys in `windowShortcuts.ts` and the workspace keys in
`workspaceShortcuts.ts`) and runs through the shared
dispatcher.

## Contextual handlers

A contextual handler takes
precedence over the global handler for the same chord while its surface is
mounted, and unregistering it restores global handling. Undo and Redo yield
while a text field, editable surface or terminal owns input.

## Who hears the numbers and Enter

At any moment one thing hears 1 to 9 and Enter, and `keyOwnerOf`
(`shared/keyboard/keyOwnerOf.ts`) says which, in this order:

1. An open overlay: a popover, a menu, a dialog, or the notes panel from the
   press on, before its code is loaded. A card behind it is deaf. A card inside
   the top one hears.
2. Fido, while it waits for a pick or a yes (`isFidoAsking`). Enter confirms from
   anywhere on the page, a marked choice of another card included. A text field
   keeps its keys, and a focused button is pressed by its own Enter.
3. The card in view: a question, a request to allow or a Lead's plan, on Home, on
   the Overview and in the chat. In a chat the empty message box marks an answer of
   a permission or a plan. For a question a number there is text, since one press
   sends.

A card asks `hearsKeys` with its own element before it reads a key. The decision
desk does it for every card on it. Under an overlay Home also takes no focus, and
`homeDeck.card` gives no card, so an answer said to Fido can't reach the agent
behind it.

A chat with no message box, such as the drawer of a resolver, shows every open
question at once. The question that has the focus hears the key: a card presses the
desk with its own id (`desk.press({ id })`), and each card counts its own 800 ms in
view. A key with no id goes to the first card of the desk.

When the last overlay closes, the card on Home or on the Overview, or the open
question of a chat, hears the numbers without taking the focus, so Esc still gives it back to the button that
opened the panel. It hears them 800 ms after the close, from that button or with
the focus on nothing (`useKeysGivenBack`). Enter on the button presses the button.
A text field, another control, Tab or a click ends it. If two cards on the page
could hear that number, such as two chats side by side, none does until one has the
focus.

A card of the app that arrives by itself (an update) and a list in
Fido's chat are not overlays here (`topOverlayOf`).
`one-thing-hears-the-numbers.test.ts` fails on a file that reads a number key, or a
card of a request that reads Enter, and doesn't ask.

## Close and focus keys

⌘W (Close or go back) closes one level and never quits the app (⌘Q quits). On macOS the
File menu item Close (`app.close`) owns the chord and emits `goodboy://menu`
with that id (`app_menu.rs`); `useMenuCommands` replays it as the registry
shortcut, so the same dispatcher runs the press; elsewhere the chord is
Ctrl+Shift+W.

Each press closes one level: a popover or dialog, then the terminal tab (a
running process asks first), then the open drawer, then a studio, then the
session view up one page, and on its first page the session itself, which
closes to Home. It closes what you see: under a studio the session drawer is
parked, so the studio closes first and the drawer comes back with the session.
Home and the Board do nothing.
`terminal.closeTab` is the scoped entry that declines when a popover is open or
no tab is selected, so `app.close` takes the press.

⌘⇧W (`slot.close`, Ctrl+F4 elsewhere) closes the focused panel of the frame
(`closeSlot` reads `focusedShellPanelOf`): a tool of the grid or the detail.
With the page focused it closes the top of the side slot and nothing else: the
other half of the pair stays shown, a second press closes it, and with
no drawer shown (none open, or one parked under a studio) it does nothing.
F6 and ⇧F6 (`panel.focusNext`, `panel.focusPrevious`, kept with the two close
keys in `windowShortcuts.ts`) move the focus through page, detail and the
grid's panels and back to the page (`stepPanelFocus`). On macOS the
File menu item Close the panel owns the chord, so the press reaches the app
even when a terminal or a web page has the keyboard.

## One new

⌘N is a new session (`session.new`) wherever you are, and a new workspace
(`home.newWorkspace`) on the first page, where none is open. A new chat has ⇧⌘N,
a terminal tab ⌘T. New in this session and New question are buttons with no key.
Each contextual entry carries a `scope`, so the
registry binds a chord once per place, and a contextual handler that declines
hands the chord back to the global one. A
waiting voice card (`voiceCard` scope) asks before every other scoped entry,
so Enter confirms the voice step and never runs the row under it. ⌘K is
the way to go anywhere: every global new and go-to is an entry in Search or run, and the
Shortcuts page says so once.

## Moving a shell

On a shell tab, Shift+Enter lifts it, the arrows choose a place in a strip or a panel edge, Enter
drops and Esc cancels. The drop is one undoable operation, so ⌘Z puts the shell back.

## Undo

**Not now** on a Next suggestion adds no chord of its own: it is an `undoable` operation, so the global `app.undo` (⌘Z) restores it in stack order, and it yields to text fields like every undo.

On the Commits page, ⌘Z undoes the latest local edit and ⌘⇧Z redoes it.
The header controls advertise the same registry chords. Leaving the page
clears the edit stack and releases the handlers; its Git backup refs remain.
Busy edits consume neither a new operation nor a queued undo. The dispatcher
and the live history tests cover contextual precedence, text-field ownership,
page cleanup and both chords.
