# Shortcuts

> **Read this when** you add or change a keyboard shortcut, a plain key a surface answers, an Esc handler or a per-OS combo. **Not for** the full key table users see ([keyboard.md](../keyboard.md)) or the one Esc stack of layers ([studios.md](studios.md#one-esc-stack)).

## One registry

There is one registry of shortcuts. Nobody writes a combo string by hand outside
it, so no two surfaces can claim the same chord and no shortcut can exist
without being documented. The plane is for the dispatcher.

| Plane   | Modifier | Holds                                              |
| ------- | -------- | -------------------------------------------------- |
| app     | ⌘        | app-wide chords                                    |
| session | ⌘⇧       | session chords                                     |
| lens    | ⌘⌥       | the lens surfaces                                  |
| `pane`  | none     | plain keys a surface answers while it is on screen |

Read as four rules, and a new chord has to fit one. ⌘ does something in the app
(⌘K, ⌘F, ⌘N). ⌘⇧ is the bigger or other kind of the same thing (⇧⌘F searches
everywhere where ⌘F finds here). ⌘⌥ opens a page of this session. ⌃ goes to a
place (⌃1 to ⌃9 and ⌃0, and ⌃\` for the Terminal). A plain key acts on the row under you.
A place has one key and a tool list has none: Board is ⌃2 only, and the Linear,
GitLab and Jira lists open from the palette.

### Find and Search

⌘F (`find.view`) finds in the view you are in, and ⇧⌘F (`search.open`) searches
everything. Off macOS they read Ctrl+F and Ctrl+Shift+F. One handler owns ⌘F
(`useFindShortcut`): a focused terminal keeps it for its scrollback, a surface
with its own find bar claims it with `useFindClaim` (the Browser pane while it
holds the keyboard), and with no claim it falls back to Search. The macOS menu
carries both: Find in Edit, Search Everything in File.

The diff's `pane` keys are J and K (next and previous file),
V, N (Next), C (comment on a line), F, and / (find a file).

### Plain keys

A plain key (no ⌘, Ctrl or Alt) yields on its own: the dispatcher skips it while
a field, a select or the terminal has focus, while a modal dialog is open, and
when something below already claimed the event. `useLetterHold` rests the letters
only (a field closed in the middle of a sentence): Enter, Esc and the digits
still work, so a card of Fido above the page still hears them. A surface registers its plain
keys with `useShortcut` and an enabled flag, never with its own window listener.

### Per-OS combos

An entry carries its own combo for other systems where the plain mapping would
collide.

- The terminal's new tab: ⌘T on macOS, Ctrl+Shift+T elsewhere, where Ctrl+T
  belongs to the shell.
- Ask (`ask.open`): ⌘L on macOS, Ctrl+Shift+L elsewhere, where Ctrl+L clears a
  terminal.
- Off macOS, typing wins over the lens plane. An AltGr character, or a Ctrl+Alt
  combo typed into a field or the terminal, never fires a shortcut.

### Reload

Reload (`view.reload`, ⌘R) reloads where you are: `reloadWhereYouAre` picks one
surface registered with `useReloadSurface`, first match wins:

1. a surface with a native view (the Browser pane) while the window page
   has no focus, because the keyboard is in its webview and the key reached the
   page through the menu bar;
2. the surface that holds the last click or focus;
3. the main surface on screen (the session or a page such as Mail);
4. with none, nothing happens.

Reload Goodboy is the only window reload and has no key. It is a View menu row
(`menu.reloadApp`) that sends `goodboy:reload-app`. With the Browser holding the
keyboard it reloads the tab without cache, as Shift-click on Reload does.

## Groups, scopes and rows

- **Group.** Every entry names the task `group` it belongs to (General,
  Workspaces, Navigate, Session, Views, Lists, Comments, Changes, Window; ids stay
  `review` and `diff`). Settings > This Mac > Keyboard shortcuts lists the groups
  in that order, read top to bottom per column.
- **Scope.** An entry that works only in one place carries a `scope` (Tasks and
  Notifications lists, the Branch page, the terminal, a chat composer, an
  activity row, a workspace open, a code or an explore session). The page prints
  the place under the group name when the whole group shares it, or under the
  row when it does not.
- A scope lets two surfaces use the same plain key: J, K, R, S and E mean other
  things in a list than on the Comments tab. The registry test asks combos to be
  unique inside one scope and never to shadow a global one.
- **Family.** Entries that share a `family` (the nine workspace digits, the nine
  terminal tab digits and the nine place digits) render as one row, "Go to workspace
  1 to 9" with ⌘1-9 for the first, while the
  registry keeps one entry per chord. A family is only for chords that do the
  same thing to a different index. One action has one key, so no row lists two
  chords for it.

## Keys a focused control owns

A few entries are keys a focused control answers, not global chords. They sit in
the registry so the list and the tooltips name them. The control that owns each
one handles its own key event and never registers it with the dispatcher.

| Keys                                                                                                                                                          | Owner and rule                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Submit, ⌘↵ (`composer.submit`)                                                                                                                                | the one id behind every composer, editor and the workspace switcher; `isSubmitChord` keeps the lenient match that accepts Ctrl as well as ⌘                                                                                                   |
| ↵ `composer.send`, ⇧↵ `composer.newLine`                                                                                                                      | the two message keys `PromptField` reads (docs/turns.md → One composer)                                                                                                                                                                       |
| ⇧↵ Open the run of an activity row                                                                                                                            | the only combo without ⌘; the row matches through `eventMatches`                                                                                                                                                                              |
| `list.next`, `list.previous`, `list.open`, `list.openInTool`, `list.reply`, `list.ask`, `list.look`, `list.star`, `list.dismiss`, `list.later`, `list.search` | `useListKeys` matches them against the registry, so the rail hints, the Shortcuts page and the guide read the same entries; it keeps its own window listener because Enter must yield to a focused button (a row button of the list excepted) |
| Select every fixable comment, ⌘A (`review.selectAll`)                                                                                                         | allowed ⌘A because the Branch page answers it only outside a text field                                                                                                                                                                       |
| `selection.toggle`, `selection.all`, `selection.clear`, `selection.delete`                                                                                    | `useSelectionKeys` matches the first, second and fourth; `SelectionBar` answers Esc through the escape stack; `selection.all` may use ⌘A because the hook yields to a text field                                                              |
| Back in a session, or Home, ⌘↑ (`nav.up`)                                                                                                                     | carries `yieldsToText`, so it may use a combo a text field owns                                                                                                                                                                               |
| Back in a session, Esc (`nav.crumbUp`)                                                                                                                        | the last rung of the one Esc ladder (`escapeLadder`), named so the Shortcuts page shows it; the scoped Esc keys (`overlay.close`, `selection.clear`, `agent.stop`) answer first, which the registry test allows by name                       |
| ⇧F10 (`menu.open`)                                                                                                                                            | opens the context menu of the focused row, matched through `eventMatches`                                                                                                                                                                     |

Every other id is bound with `useShortcut` or `registerShortcut`. An id a control
reads itself is declared in `shared/keyboard/testing/localShortcuts.ts` with the file
that reads it and a word that file must still contain. `shortcutsBound.test.ts`
fails on an id with neither, on a local id that something also binds, and on a
bound id the registry does not have. `palette/shortcutsShown.test.tsx` fails on a
palette row that shows a key nothing reads, and on a lens key with no row.

## A shortcut is taught where it is used

A control that has one shows it: as a pill on hover in dense rows, and as a
glyph in parentheses in tooltips. Where the row is too tight, the tooltip is the
only place it shows.

## Esc never leaves full screen on macOS

A full-screen window keeps its Space when Esc goes unhandled. The web layer still
gets every Escape keydown first, so popovers, the palette, drawers, studios and
inline edits close or cancel as usual; only the leftover key stops before AppKit.

1. `useKeepFullScreenOnEscape` arms a last window listener on every Escape
   keydown, after every in-app handler, and prevents the default so WebKit never
   hands the key back to the window.
2. As a second layer the window class (`src-tauri/src/fullscreen_escape.rs`)
   replaces `cancelOperation:`, `keyDown:` and `toggleFullScreen:`, keeping any
   original implementation for other keys, and drops an Esc in full screen.

Leave full screen with the green button, View > Exit Full Screen or Ctrl+⌘F.
