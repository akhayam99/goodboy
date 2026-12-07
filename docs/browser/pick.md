# Pick an element

> **Read this when** you change Select an element. **Not for** the console
> that shares its runtime ([console.md](console.md)).

Select an element sits in the address row before Console, in the pane and on
the Browser page, with the `SquareDashedMousePointer` glyph. `browser.pick`
(⌘⇧C) toggles it while a tab is shown, and as a page key it works with focus
in the page. The session is the shown tab's, and Send keeps you on the page.
On a workspace tab, outside a session, the button is off and ⌘⇧C does
nothing: there is no Lead to take the pick.

## In the page

`page_runtime/pick.js` listens for an event under the read name plus `:pick`
(`console::pick_event_name`) carrying `start`, `stop` or `read`.

On `start` it adds one host element with every style inline and `!important`,
a closed shadow root and a layer over the view, so page CSS cannot hide it and
its capture listeners stop every pointer event before the page's. It draws the
hint, an outline and a label under the pointer (the React component when the
fiber has a `_debugOwner`, else tag, class and size), and a filled outline per
pick. A click picks one, ⇧-click adds or removes one, up to four
(`MAX_PICKS`). Esc in the page stops and marks the pick as left.

A pick notes the tag, a label, a selector (an id or `data-testid` anchor, else
up to five `nth-of-type` steps), the visible text (1,000 characters), the
outer HTML (4,000), fifteen computed styles, the rect in view points and the
address.

On a loopback page it also finds the source:

1. It takes the first same-origin frame of the fiber's `_debugStack` outside
   `node_modules`, `.vite` and `/@`.
2. It fetches that module with the page's original `fetch`.
3. It maps the line through the inline or same-origin source map, giving the
   original line and the path from the map's `sources` and `sourceRoot`.

Another origin, `node_modules` or a path above the served root gives no file.
React before 19 or a production build gives no component and no line, and the
rest still works.

## The read

`browser_pick` takes the tab id, the session id, the op and the last round
seen. It refuses like the console read (`session_tab`), runs with
`eval_with_callback`, and parses the answer as page data
(`pick::pick_answer_of`): at most 200 kB, a load id, four picks with every
field capped, a rect only when finite and at least one point each way, a
source only with an absolute path and a line. When a later round brings picks
it gives focus back to the app window, so the message box takes the keys.

`useElementPick` sends `start` on the gesture, turns on only after the page
answers, then reads every 150 ms, dropping answers for an older gesture.

- A new load, an unheard runtime, `isOn: false`, a failed read or another
  shown tab ends the pick.
- A failed read, another tab, a hidden pane and an unmount send `stop`, even
  for a start not yet answered.

## The message box

`BrowserPickComposer` sits under the address row, not over the page, since
anything over the native view covers it. `PickToLeadField` (in
`work/sendToLead`) is an `AgentComposer`, typed in the app, so a page never writes into a message. Its
head is the component and `path:line`, or the element count. The **To** chip
(`PickLeadTarget`) is the open Lead `useLeadChoice` finds in the tab's
session, or a menu when there are several, or "To a new Lead" when there is
none. The model chip is the one of that Lead and has no effort row: the Lead
keeps its own level. Attach adds files next to the picks. Enter and **Send**
send, ⇧Enter is a new line, Esc leaves and stops the page.

## Send

`pickedAttachmentsOf` captures the tab, load id, picks and page title at the
gesture.

1. It sends `stop`, so the overlay goes and the rects are fresh.
2. `browser_element_snapshot` crops each rect. It refuses a changed load id or
   a tab that navigated during the picture. On macOS it uses a
   `WKSnapshotConfiguration` after screen updates, at the view's scale; an
   empty image or one over 5 MB is none, and other systems give none. A crop
   that returns after the shown tab changed is dropped.
3. `elementAttachmentOf` writes one markdown file per element: address, page
   content note, heading, file line, selector, size, text, styles and HTML cut
   at 4,000 characters, through `redactSecrets`, with a source of kind
   `element` and a PNG when there is a crop (`dataBase64`).
4. The files and the note go to the Lead as one message: `sendToLead` with the
   chosen model, or `startNewLead` when there is no Lead. Without a note the
   message reads "Look at what I picked on the page." The entry sits under the
   key from `pickLeadKeyOf`, and `BrowserLeadLine` shows it with `SentToLeadRow`
   (Retry, Undo). The pane never opens another session.

`elementFileOf` maps the served path into the worktree only when the page's
loopback port is listening for a process this session owns (worktree, then the
process folder, then the path); a climbing path gives none. The app stops
reading the page while it sends. A send that was not saved stays on the line
with its files and goes again on Retry.

## Under the hood

- `browser/pick.rs` drives the picker and parses its answer;
  `browser/snapshot.rs` crops an element.
- Tests: `browser::pick::tests`, `browser::snapshot::tests` and the two
  `pick.test.tsx` (BrowserPane, BrowserStudio) pin the caps, the refusals and
  the flow in the pane and on the page.
