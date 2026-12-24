# Addresses and history

> **Read this when** you add a place, a target or a stored page, change what Back, Forward, ⌘↑ or a reload does, or touch how a window comes back. **Not for** the write rules behind an address ([state-writes.md](../typescript/state-writes.md)) or the head on screen ([session-rail.md](session-rail.md)).

Every view has an address, and one history per window and workspace records it. The
navigation slice (`store/slices/navigation/`) owns both.

## A Location

A `Location` is where you are plus how the page was: `place` (Home, the board or a session
view: lens, open agent and one target, such as an artifact, a run, an issue, a diff
focus, a Branch section or a thread), `studio` (the app studio over it; a session
has none of its own) and `focus` (the open drawer and the scroll). It carries only
what a screen reads. `locationKey` prints the text form for tests and logs:

| Address                                  | Place                                                       |
| ---------------------------------------- | ----------------------------------------------------------- |
| `home`                                   | Home                                                        |
| `board`                                  | the Board                                                   |
| `s/{session}`                            | the session Overview                                        |
| `s/{session}/branch/comments`            | a Branch section                                            |
| `s/{session}/branch/pr`                  | the branch's Overview section                               |
| `s/{session}/workflows/{run}`            | a run                                                       |
| `s/{session}/agents/agent/{agent}`       | an agent                                                    |
| `s/{session}/branch/comments/t/{thread}` | a thread, with a fix run transcript in the drawer when open |

A window an older build saved with an agent tab, an Explore folder, the Explore or
Scripts lens, a selection or revealed rows still loads: `withoutRemovedPages` folds
those parts (see Stored places), and an unknown lens opens the Overview, never a
blank page.

**An open item is named by the address.** A thread (the Branch target's
`threadId`) is an item: the address names it while its panel is open, read by
`captureLocation` from the one open drawer. Closing the panel (Esc, the X, ⌘W, or a
tool pressed over it) clears the address too, and a reload reopens the same item. An
item is not depth: back from it leaves the page. A question is not an item: it is
answered where it shows, and its Overview tile is one more place to answer. Going to
a question is a move to its own run or agent page with no drawer and no address of
its own (`openQuestion`); a stored window that still holds a question target opens on the
Overview (`withoutRemovedPages`).

## One door

Every move goes through `navigate({ to, mode })`, `back()`, `forward()`, `backInSession()`, `up()` or
`amendFocus({ patch })`; `sessionPlace`, `agentPlace` and `BOARD_PLACE` build the
`to`.

- **A move lands exactly where `to` says.** A place with no target is the list
  (Artifacts), never the object shown before, so a caller meaning an object
  passes it as the target. Opening a row is a move Back undoes (`openArtifactPage`,
  `openGithubIssue`).
- **Back to the row.** Artifacts write the opened row's id into
  `focus.returnRows` and its index into `focus.scroll` with `amendFocus` first
  (`useRowReturn`), so Back scrolls to it even when a row landed above; the index is
  only the fallback for a place saved before ids.
- **Back to the card.** A card in the Lead chat writes its agent into
  `focus.returnRows['lead.card']` (`leadCard`). The chat comes back at that card, with
  the finished rows open when the card is one of them (`useLeadCardReturn`), and
  forgets it, so the next visit opens at the latest message.
- A background write, such as a run starting, never moves the page.
- **Only the slice writes the view keys** (`activeLens`, `selectedAgentId`, the
  focused target). `__tests__/navigation/oneDoor.test.ts` fails when `features/`,
  `app/` or `shared/` calls `setActiveLens`, `setCurrentSession` or `selectAgent`.
- **A reload keeps a session it can still show**, archived ones included
  (`selectSessionById` in `restoreLocation`). A workspace load empties the archived
  list, so when the saved session is not open `restoreLocation` awaits
  `loadArchivedSessions` first.

## Aliases live in `canonicalLocation`

Only there, before a place is recorded, so no view redirects after it mounts.

- An agent resolves to its home lens, an unknown agent to Agents.
- The pull request and Comments are two lenses that never alias: a door to the pull
  request lands on `pr`, to comments on `review`. On a code-host branch both become
  a Branch section.
- The Branch sections have one registry, `BRANCH_TAB_REGISTRY` in
  `features/branch/branchTabs.ts` (id, label, address token, shortcut,
  availability); `branchTabsOf({ state, hasComments })` returns them in order
  ([branch-page.md](branch-page.md#sections-and-landing)).
- One resolver decides every door, `unavailableBranchTab` in `canonicalLocation.ts`
  through `resolveBranchTab`: `comments` with no pull request and no comment becomes
  `files`, `checks` with no pull request becomes `pr`, every other address stays.
  While `pr` is not available its address parses and prints but lands on `comments`
  (a review being written on `files`), so a pasted or restored `pr` never errors.
- **Changes is a place of a branch.** On a session with a branch a `files` place
  becomes the Branch Changes tab (`branchPlace` with `tab: 'files'`), on the place's
  mount or else the branch looked at last (`doorMountPath`), keeping its file focus.
  A folder session keeps `FilesPane`. A stored `diff` target with `page: 'history'`
  opens the pull request's Commits.

## An address carries its own mount

- `canonicalLocation` never fills a missing mount: a Branch address with `mountPath:
null` stays `null`, and the page shows the active mount when it renders.
- A caller acting on a mount passes it (`branchPlace({ mountPath })`, `lensPlace({
mountPath })`); a door meaning "the mount on screen" leaves it out, and
  `lensPlace` reads it once through `doorMountPath` at the click.
- Back and a reload never move the write destination: the page shows the mount the
  address names, and a write confirm names its repository.

A Branch address also carries `mountId`, null when no mount is known:

1. `branchPlace` leaves it null.
2. `navigate`, Back, Forward and a restore pass every address through
   `withKnownMount`, which fills the id from the path, moves a stale path to its id's
   folder, and makes an id no mount has unavailable (no mount, no focus) instead of
   taking whatever mount now sits at the old path.
3. Only an address without an id falls back to `mountPath`.
4. The open page keeps its id in `diffMountId`, so `captureLocation` saves it by id
   with the id's current folder after a worktree moved.

The journeys are the rows of
`__tests__/surfaces/navigation-flows/target-identity.rows.tsx`.

## Push, amend, replace

- A new place pushes (board and session, session to session, lens, child, a sibling
  from a switcher); pushing the current place replaces it. Page state amends the
  current entry; canonical rewrites replace.
- The stack keeps 50 entries in memory, one stack per workspace, so switching
  workspace finds its history again.
- **Back restores the entry as it was; a forward move arrives clean.** Before a push
  the live view is captured into the current entry, so Back finds the same run,
  artifact or diff focus. A forward move (Sessions, palette, notification,
  Board) starts with an empty focus. A page tab navigates first and clears the run
  and artifact focus after, so the clear never reaches the entry it leaves
  (`openSessionPage`).
- **Dead entries fall out.** An archived or deleted session removes its entries and
  collapses the duplicates; a gone agent falls back to its home lens.

## Back in a session

**Back goes where you came from, and says so.** `backOf({ state, sessionId })` returns
the page a session goes back to and its word. The back button in the head, Esc
(`escapeLadder`) and ⌘↑ (`up`) all read it, so the word is always the page the click
lands on. `backInSession({ sessionId })` does the move.

1. **The page before**, when it is in the same session. The move is a real step of the
   history (`goHistory`), so the page comes back with its scroll and rows, and Forward
   returns.
2. **Else the parent** (`parentPlace`): the agent that started this one, the list or the
   Changes that hold it, else the Overview. This is the case after a restart, in a new
   window, and for a jump from Home, the palette or a notification. The parent goes into
   the history just under the page (`insertBelow`), so ⌘[ from the parent still returns
   to where the jump came from, Forward returns to the page, and backs in a row always
   end on a tab.

The walk through the history (`walkBack`) follows four rules:

- An entry of the same page is skipped. `pageKeyOf` says what one page is: every section
  and thread of a branch is one page, a file or a commit in Changes is its own.
- A page that is gone is skipped (`isPageGone`): a closed agent, a removed branch, a
  deleted artifact. A list that is not read yet proves nothing gone.
- Home, the Board, a studio or another session ends the walk.
- **A split reads each session apart.** The window keeps one stack, so an entry of a
  session that is on the stage now is passed over, not taken as the end. Each pane reads
  its own page with `sessionLocationOf`, focused or not.

The word (`pageWordOf`) is one fixed word for the kind of page: Overview, Runs,
Artifacts, Context, Lead, the short name on the agent's card (`agentLabelOf`), Branch,
Changes, Artifact. Before the agents of the session are read the parent of an agent is
unknown: the word is `null` and back does nothing.

**Close a session** goes to Home (`closeSession`, the Close button at the
end of the session head, ⌘W as the last rung and ⌘↑ on a session tab). When the entry
before the session is Home it is a step back, so the history stays clean; from the Board or
another session it pushes Home, and Back reopens the session as it was left (`upTo`). It is
navigation only: no agent stops, nothing is archived, the Board still lists the session.
Esc stays inert on a session tab (`backOf` is `null` there). Closing an app studio is a
step back too.

| Control                    | Follows                                    | After a reload |
| -------------------------- | ------------------------------------------ | -------------- |
| Back button and Esc        | `backOf`, only inside the session          | the parent     |
| ⌘↑                         | `backOf`, then Home from a tab             | the parent     |
| ⌘[, ⌘], the top bar arrows | this window's stack of 50, across sessions | empty          |

- When a back lands on the Overview from an agent, `keepLeadRow` writes the agent
  into `focus.returnRows['board.lead']` so the board shows its row.
- **A tool is not an entry.** The tools open in the dock and belong to the window,
  so Back, Forward and Esc never open or close one
  ([dock-grid.md](dock-grid.md#the-dock-saved-on-the-window)); ⌘↑ goes to Home.
- **An Auto run keeps one frame.** The run page and every agent page under it draw
  the shown agent's page with no rail (`LeadPage`), the agent in the address, so a
  reload, Back and Forward restore it; an agent line in the chat opens that agent.

### Keys

- ⌘[ and ⌘] (`nav.back`, `nav.forward`) and the mouse's back and forward buttons
  walk the stack.
- ⌘↑ (`nav.up`, `goUp`) is the back button. On a session tab, with nothing to go back
  to, it goes to Home (`closePlaceOf`), the same as Close. In a studio it runs the parent crumb
  of the `StudioTrail` on screen (`studioUpSlot`: Impact › Spend › a provider goes to
  Spend, a full Tasks record to the list); a studio with no trail parent closes. It
  yields to a text field.

## Stored places

One fold, `withoutRemovedPages`, maps every place an older build saved to its new
home. `PLACE_ROWS` (`placeRows.ts`) names the `focus.returnRows` keys that carry what
a place needs without a new stored kind.

| Stored                                                           | Opens as                                                                   |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Overview, Runs, Artifacts                                        | the same place                                                             |
| The old Questions page                                           | the Overview, where Needs you holds the open questions                     |
| Changes page                                                     | the Branch page Changes tab, on its branch                                 |
| Context panel, any section, or the Goal, Decisions, Summary lens | the Context tab, `context.section` = that section (`history` for versions) |
| The old Ask drawer                                               | the same page with no drawer (`DROPPED_DRAWERS`); ⌘L opens the Ask pane    |
| An address of the old Agents drawer or Agents page               | Runs, which opens the list of runs                                         |
| Runs with no run open                                            | the list of runs, else the Start a run field                               |
| An address of the old Scripts drawer                             | the page it sat on with no drawer (`DROPPED_DRAWERS`); a script run stays  |
| An address of the old Explore drawer or page                     | the Changes tab, `changes.mode` = `all`                                    |
| A file opened from the old Explore tree                          | the Changes tab on that file, `changes.mode` = `all`                       |
| A file opened from a link, a reading panel                       | unchanged                                                                  |
| The old Log panel                                                | the session Overview, with its last three rows and Open activity           |
| An unknown lens                                                  | the session Overview                                                       |

Every studio is a place with an address: Calendar, Your list and a Meeting are
stored like Settings, Inbox and the rest (`storedStudioOf`), so a reload and Back
return to them. One door opens one: `navigate({ studio })` pushes an entry, and
`mode: 'replace'` swaps the studio already open, which is what a column door does.
A drawer opened over a studio adds no entry, so Back never lands on a drawer. A previous release does not know these three kinds
(`opensInPreviousRelease` says so), which makes storing them a one-way door for
0.51.0. The Voice page was the same kind of door for 0.60.0. It no longer exists and a saved one opens the Goodboy chat wide.

The previous release must open every place this build saves: it folds a stored
Context tab to its Context panel, opens a stored Changes tab as that branch's diff
on its pull request page, and a saved Connections page as its Settings page.

## A window comes back where it was

1. `captureWindowLocation` reads the current entry, focus included.
2. `restoreLocation({ location })` replaces the top entry with it as a restore (a
   gone session falls back to the board, a gone agent to its lens).
3. Reload Goodboy (View menu) writes it into the reload intent in session storage.
4. Each window saves it as `window.layout.<window label>` in the settings table half
   a second after it moves (`useWindowLayout`) and forgets it on close.

After an update or restart, and on any launch with **Reopen last** on, the main
window restores its layout and reopens every other saved window with
`#restore=<old label>`, one per workspace, each reading and forgetting its layout
(`restoreLaunchLayout`). With Reopen last off a plain launch opens Workspaces and forgets
the saved windows. The history stack stays in memory: a restored window starts with
one entry.

## Tests

- `storedPlaces.test.ts` runs every stored row through a frozen copy of the previous
  release's fold (`testing/opensInPreviousRelease.ts`).
- `backOf.test.ts` holds back in a session, its word, the split and the loop.
- `navigationContract.test.ts` holds the parent, the reload and the two windows.
