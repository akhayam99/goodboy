# Context menus and the action registry

> **Read this when** you add a verb, a menu, a visible action control, a selection bar or a confirm, or a row that answers right click. **Not for** the palette's ranking ([palette.md](palette.md)) or the menu bar ([shell.md](shell.md#menu-bar)).

Every object's actions are written once, in the action registry
(`features/actions/`). A kind (`kinds/session.ts`, `kinds/agent.ts`,
`kinds/artifact.ts` and the rest) lists each verb with its label, icon, group,
shortcut from `SHORTCUTS`, when it shows, why it is blocked, and its confirm or undo
rule. `useObjectActions` resolves one target's verbs live from the store, and
`useActionEnv` runs them. A kind rebuilds its facts on every store read, so
`useObjectActions` keeps the last snapshot while `isSameFacts` finds them equal
all the way down (lists of objects included); a shallower check loops React
(error #185). The overflow menu (`ObjectOverflowMenu`), the right click
(`useObjectMenuTrigger` and the one `ObjectMenuProvider` in `App`) and the palette
read the same list, so a verb never lives on one surface only.

## Rules every menu keeps

- **Visible actions.** The primary is a visible, labelled button; frequent
  alternatives stay beside it or on their row; `⋯` holds copy and rare actions.
- **One list per kind.** Right click, Shift+F10, the menu key and the `⋯` of an
  object render the same resolved list. There is no `only` filter: `omit` takes out
  only what the page draws as a button. At most six rows, a submenu only to pick a
  value (a model, a branch, a meeting), only verbs valid now. A verb that does not
  make the list takes `placement: 'palette'` and stays in Search or run (⌘K).
- **No Open for the click of the row.** The click opens it, so Open is not in the
  menu. A row with nothing else has no menu (a workspace in the switcher).
- **A row that stands for two things** adds one submenu named after the second. A branch
  row of the Overview has the submenu of its project (`RelatedMenu`, `useRelatedEntry`),
  outside the six rows.
- **One order**, the groups of `ACTION_GROUPS`: the next step (one verb at most: Open
  PR, Reopen, Run plan, Start), what opens somewhere else, what changes it, what copies
  it. Then one line, and under it stop, put away and delete. The line is there as soon
  as a row stands above it. An icon on every row or none (`menuShapeOf` in
  `packages/ui`).
- **No verb that does nothing.** A surface says what it shows through `env.viewing`
  (`useActionEnv`, `ObjectOverflowMenu` and `useObjectMenuTrigger` take
  `viewing`): the artifact viewer its artifact, the agent header and messages
  (`TranscriptViewingContext`) its agent, the run page its run. Open, Open agent and
  Open run are never offered for the object on screen.
- **Unknown is not no.** A verb that depends on a read fact names it in `readNeeds`:
  `git` (the git status landed), `host` (the code host answered), `hostSettled` (the
  host answered or failed) or `record` (what the agent or the pull request itself
  needs, folded by its kind: Mark an agent done, Create and Write review). The mount kind keeps one read per fact (`readOf`, from
  `mountFactsReadOf`). Push, Rebase, Open changes and Edit commits need `git` and
  `hostSettled`. Create PR and Delete branch need `git` and `host`, because a request
  may exist or be merged. While a needed read is pending, an inline verb leaves its
  slot as an `ActionSlotSkeleton` of the same size and the menu draws one skeleton row
  per group (`readingActionsOf`). A failed git read hides every verb that needs it, and
  a failed host read hides only Create PR and Delete branch: the other four stay, drawn
  from what git says. A read still pending after `MOUNT_READ_DEADLINE_MS` (six seconds,
  the clock of the rail) counts as failed for the menu (`useObjectActions`), so a mount
  nobody asks the host about never keeps a skeleton. Running a verb by key, voice or
  menu refuses only when git is not read (`runReadsOf`); the run keeps its own guards.
  Verbs that need no read stay drawn at once.
- **Blocked verbs stay**, dimmed on one line, the reason as the tooltip and the
  row's description, doing nothing when chosen. A verb that does not apply to the
  state is not shown.
- **Every menu renders through `AppMenuList`**
  (radio entries for pickers, items for verbs); only `packages/ui` primitives write `role="menu"`, `menuitem`,
  `menuitemradio` or `menuitemcheckbox`.

## What each object offers

| Object           | Rows, in order. After the bar: under the line                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A session        | Open beside (while another session is open), Rename, Pin or Unpin; bar; Stop its agents (while one runs), Archive                                               |
| An empty session | The same, with Delete at the end. Empty: no agent, no branch, no artifact                                                                                       |
| An archived one  | Restore; bar; Delete                                                                                                                                            |
| Several sessions | Archive N, Restore N, Delete N                                                                                                                                  |
| An agent         | Continue (stopped or failed; Connect Claude when signed out), Reopen, Change model, Rename, Mark done; bar; Stop, Delete agent. On a Lead: Stop run, Delete run |
| A branch         | Open PR, Open in editor, Open in Terminal, Copy branch name, Copy path; bar; Close branch, or the delete of folder and branch once merged                       |
| A project folder | Open folder, Track with git (no commit yet), Publish (not online), Work on branches (with commits). On the Folder card                                          |
| A closed branch  | Reopen (it restores a deleted branch first), Copy branch name, Copy path; bar; Remove from session                                                              |
| An artifact      | Run plan, Run again, Write again or Draw again, Edit, Open in browser (a wireframe, or its own page), Copy, Save as…; bar; Delete                               |
| A deleted one    | Restore; bar; Delete permanently                                                                                                                                |
| A task in Tasks  | Start from it, or Open session, Star, Open in Linear (on a code host: Open on GitHub), Copy link, Copy its key                                                  |
| A chat           | Rename, Pin or Unpin, Mark as read or unread; bar; Archive. Archived: Restore; bar; Delete                                                                      |
| A port           | Open in browser, Open session, Pin, or Edit description and Unpin, Hide, Copy URL; bar; Stop                                                                    |
| An event         | Join call, Start transcribing, Copy link; bar; Stop transcript. Over: the menu of its meeting. Nothing to do: no menu                                           |
| A meeting        | Copy meeting, Merge into another meeting; bar; Delete transcript                                                                                                |
| A workflow       | Start a run, Duplicate, Undo changes (its page); bar; Delete (yours)                                                                                            |
| A terminal tab   | Restart (once ended) or Send last output, Rename, Split right, Split down, Copy path; bar; Close tab                                                            |
| A commit         | Reword, Combine (two), Copy SHA; bar; Drop commit. Move up, Move down and Copy subject are in ⌘K                                                                |
| The Fido chat    | New topic (only while a topic is open), Clear conversation (confirmed, only with a workspace), then the panel entries without Widen                             |

- The session's asks setting is the default of a run started without its own and of
  agents outside a workflow; the Runs header has no switch.
- **Archive N** asks once with the same `archiveConfirmOf` ("Archive 3 sessions?",
  summing `runningAgentCountOf`, saying running agents keep running). Cancel
  archives nothing. A partial failure archives the rest with Undo and names the
  sessions it could not archive above the bar, with Retry for those only. Archive
  instead on the Delete N confirm archives at once.
- Other kinds: a plan part, a Tasks record (with an open record's tool verbs), a
  pull request, an Overview worktree row (`mount`), a project, a branch's Diff
  (`diff`), a diff file, an Explore row (`exploreFile`), a commit on the rewrite
  page, a storage worktree, a script, a transcript message, a link in rendered text.

### The Next card kind

A Next card is its own kind (`suggestion`, `kinds/suggestion.ts`). Its target holds
the suggestion as data (the suggestion, the role the primary starts, whether Auto is
on), no closure, and its verbs are the card's other answers, its **⋯** items:

- one verb per project (`suggestion.rebase.<target id>`, built by `adapted`) on a
  rebase card with two or more;
- Talk it through with Auto (`suggestion.talkWithAuto`) on a card that starts a role.

The handlers live in the kind (`startRebaseTarget`,
`startTalkItThrough`); the row adds only the pending and accepted bookkeeping
(`track`).

### Linked tasks

A linked task is one row of the list behind `+N` and `+` on the Overview
(`LinkedTaskRow`): a click opens it, a drag moves it, and Unlink shows on hover and on
focus. Open in Linear (its tracker), Unlink, Move to and Remove from this branch sit in
its right click menu (⇧F10), with no kebab. `Link a task to this branch`
(`mount.putTaskOnBranch`) is in Search or run, past the six rows of the branch menu; Link a task is the single
entry for linking. Moving is one verb, `Move to`, in the row's menu, the focused issue's
`Linked to` row and the palette.

### The session menu

The Board card, the sidebar row (Pinned and Sessions) and the session head `⋯` open
the same list from the session kind, three rows in the common case and six at most.

Delete can't be undone, so it lives in the archive: an archived session has Restore and
Delete. A session with nothing in it (`isEmptySessionOf`) shows Delete too. On any other
session Delete stays in ⌘K, dimmed, with the reason "Archive it first", and ⌘⇧⌫ says the
same in a toast that has Archive.

Everything else carries `placement: 'palette'`: Open, Comments, Changes, Open in
Terminal, Open in editor, Start…, Link work, Set limit…, Mark as read and unread, Refresh
session, Ask about this session, Write title and goal, the copies and the stage moves.
The run setting also sits in the Set limit form: the box follows the live setting until
you tick it, a save whose limit landed but whose run setting failed says so, and Save
again sends only the run setting.
The card is `select-none`, like every row with `ROW_HOVER` or `ROW_INTERACTIVE`
(`SelectableRow`, `InteractiveRow`, `ListGridRow`).

## Visible controls and action runs

`slot` says which available actions also get a visible control: `primary`,
`secondary`, `inline`, `nudge`, `notice`, `hover`, `section`, `chip`, `empty`, or
`menu` (the default, menu alone). A surface reads its buttons from it (the artifact
viewer header, the Branch header, the worktree row), at most one primary and three
secondaries; the menu, the right click and the palette ignore `slot`.
`useActionControls` draws them with the pending words on the control, the blocked
reason under the header, and a failure with Retry under the control.

### One run per target

Runs live in the `action-runs` slice (`store/slices/action-runs/`), one per target.
`actionRunKeyOf` names a pull request by session and mount, a mount and its diff by one
key per mount, and a session, an agent, a branch and a stored artifact by their ids, so
the Branch header, the rail row and every other surface on that target share one busy
mark, refuse a second press and show the same result, even after the starting surface
unmounts.

- Every mounted controls hook is a surface of its key. A settled run is dropped when
  the last surface unmounts and when its session is deleted; a failure that settles
  with no surface left is logged unread.
- A pending run older than ten minutes resets when a surface mounts again.
- A kind with no key keeps a run per hook instance, dropped on unmount.
- Every path that runs an action (menu, right click, palette, shortcut, voice) ends in
  `bound.run`, and `claimedRunOf` claims the object's key there for an action that
  defines `pendingLabel`. A caller that already holds the run (`useActionControls`
  sets `isRunClaimed` on its env) is not claimed twice. A second action on a held
  object does not run: the very same action pressed twice stays silent, a different one
  throws `Another action is running here.` (`ANOTHER_ACTION_RUNNING`). The menu shows it as
  its failure toast, the palette, a shortcut and the ask buttons as the same toast
  (`runActionShown`), voice as the reason of the step. A failure never stays on a
  claimed run: it is thrown back to the caller, so the menu says it in its toast where
  the action started, whether or not another surface of the key is drawn.
- The Rebase and Push of a Next card, and the Rebase on another branch picker of the branch
  page, claim the same key of their mount before they start (`claimMountRun`); a refused
  claim keeps the picker open with the same sentence. A Push in the branch menu while a
  rebase from Next prepares, and a Rebase from Next while a push runs, both say `Another action is running here.`. The
  rebase words ("Replaying 3 of 7") still come from the history run, and a run that ends
  at a conflict gives the key back.
- The wait is drawn where the press happened: the row of the menu reads busy with the
  pending word (`toMenuEntries` takes `busy` from `useObjectRun`, and an action's own
  `isBusy` fact counts too), the `⋯` trigger (`ObjectOverflowTrigger`, `BranchOverflow`)
  takes `isBusy`, the rail row shows a `working` chip, and `ActionStatusLine` says the
  pending word with the seconds when the running action sits in the menu slot, in the
  session header too. The busy `⋯` trigger still opens, on click, Enter, Space and the
  arrow keys, and so does the right click menu. While a run waits, its row is busy with
  its word, a row with a `pendingLabel` is blocked with `Another action is running here.`,
  and every other row (copy, open, change base, rebase on another branch, terminal) works.
  The Branch `⋯` runs a row with a `pendingLabel` through `controls.trigger` and any
  other row directly, with its failure in the usual toast.
- A mark never flashes: `usePendingMark` draws nothing for the first 150 ms of a run, so a
  fast action ends before any busy look appears.
- A confirm that meets a run another surface started stays open.
- A Next card verb runs through `useScopedRuns` (`next:<session>:` keys in `action-runs`),
  so leaving the overview and coming back keeps its busy mark. A rebase card keeps the
  rebase fact (`useMountGitWork`) and is not claimed a second time.
- The Branch overflow runs close and convert to draft through the same controls.

### Pending and done words

- A button reads `pendingId` through `actionButtonStateOf`: busy, `pendingLabel`,
  the elapsed seconds after three (`busyWordOf`, also used by `mountGitWorkOf`).
- A mutating action defines `pendingLabel` and `doneLabel`. When it ends,
  `ActionRunLine` (under `ActionStatusLine`) shows the `doneLabel` sentence with a
  dismiss button until the next action; a run returning `'unchanged'` (a rebase that
  stopped or went to the history rewriter) shows none.
  While the action runs, `ActionStatusLine` holds that line's place with an
  invisible row (`isReservingDone`), so the sentence lands in the space it already
  has and the page below does not move; an action without a `doneLabel` holds none.
- The controls set `isOutcomeShown` and `hasRunSurface` on the env, so a pull
  request write failing with a surface mounted is logged as a read row with no
  toast, and Merge and Mark ready skip their toast; the palette keeps them.
- The Mark ready done line keeps a Follow button to the pull request tab (`doneTo`)
  while that tab is not open.

### Preview, tint and held rows

- A verb may carry a `preview` (a role today). A menu given `onPreview` calls it
  with the descriptor while the row is hovered or focused, and with `null` when it
  leaves or the menu closes; the surface draws it (the Next tile shows the role).
- `iconClassName` tints a verb's icon (the role colour).
- A verb that opens a host page writes no host word: `label` `Open`, `iconOf` the
  host logo (`shared/components/hostIconOf`), `ariaLabel` the spoken `Open on
GitHub`, read by the menu row, the bar verb, the button and the palette. The host
  is a logo, never text.
- `ObjectOverflowMenu` also takes `track` (wrapping every run: pending keys,
  accepted outcomes) and `isHeld` (a row visible but unable to run: `isDisabled`,
  `aria-disabled`, description kept). All three are optional, and no other surface
  sets them.

## Pointer, keys and focus

- The menu opens at the pointer and flips to stay 8px inside the window. It takes
  the focus once it is placed, since a hidden menu refuses it (`ContextMenu`). ⇧F10
  (`menu.open`) and the Menu key open it on the focused row; Control-click is a
  right click.
- Arrows, Home and End move, typing jumps to the first match, Enter runs,
  ArrowRight opens the one submenu level, Escape closes and returns focus. The row
  acted on keeps a primary outline (`data-menu-open`) while the menu is open.
- **Focus after a removal.** A verb that removes its row (archive, delete, close)
  leaves focus on the next row, across a group, or the one before on the last row.
  The right click and `⋯` capture the neighbour before the write (`keepRowFocus`, on
  `captureReturnFocus`). Rows carry `data-row` (`ListGridRow`, `InteractiveRow`, the
  rail branch row, the Overview branch row) or `data-select-id` (the Board card), so
  a redrawn neighbour is found again. The search stays in the row's landmark: a
  list's sole row hands focus to its list. Undo puts focus back on the restored row
  once done; a row that only changes keeps focus. `ActionConfirmPanel` passes the
  same `returnFocusTo`.

## Selection

- **Like Finder.** A right click on a row in a multi-selection acts on the whole
  selection (the several sessions kind, the several chats kind); on an unselected
  row it clears the selection and acts on that row.
- **One selection bar.** The Board, the chat list, Review, Branches and the Storage
  lists share `SelectionBar` (`packages/ui`), floating at the bottom of the owning
  surface with Clear, the count, Select all and the verbs; the scroller takes a
  bottom margin so the bar never covers the last row.
- The sessions bar takes its verbs from the `sessions` kind through
  `ObjectSelectionBar` (`shortLabel` on the bar, `label` as the accessible name);
  the chat list does the same with `chats` (Archive, Delete).
- A verb that undoes runs at once with the Undo toast; one that does not asks in a
  confirmation above the bar with what goes and stays (`goes`, `stays`, `items`,
  `altActionId` on `ActionConfirm`).
- The bar's `aria-live="polite"` dock announces `n selected`; with a session
  selected, a quiet line under it reads "Shift click for a range, Option click to add
  one".
- **Board cards draw no checkbox.** A card is its optional ticket key, its title and
  its state node (never hidden). The selection is a modifier click (Shift for a
  range, Option, Command or Control for one), Shift+Enter, Alt+Enter and Alt+Space on
  the focused card, Shift+Arrow, X on the hovered or focused card, and Command A. A card keeps `aria-pressed` on its title button,
  its state word as the description. Chat rows, Review, Branches and Storage keep
  their checkbox (on chat rows in the state node's place, `StateNode`
  `isCheckboxSlot`). The lasso stays.
- Storage (branches, worktrees, artifacts), the session Artifacts page and the session Runs
  page share `useListSelection`: click, Shift click for a range, Command or Control click for
  one, a plain click while a selection is open, Command A, Esc, and a lasso drag with a
  `SelectionMarquee`. Their rows carry `data-select-id` and a `SelectionCheckbox` (a
  `ListGridRow` takes a `selection`), and their bar is `BulkSelectionBar`, which holds the
  confirm inside it. Rows that a pointer can drag across are `select-none` (`ROW_POINTER`), so
  a drag never highlights text. Artifacts delete softly with one grouped Undo; Runs only
  stop.
- The keys are the registry's `selection` group (`selection.toggle` X,
  `selection.all` ⌘A, `selection.clear` Esc, `selection.delete` Delete), run by
  `useSelectionKeys` only while the pointer or focus is in the list. Esc goes through
  the escape stack: the confirmation first, then the selection. Review keeps its own
  `review.select` and `review.selectAll`.

## Confirm and undo

- **A confirm is one placement**, anchored to its trigger (`ConfirmPopover`): Cancel
  has focus on a danger confirm, `Cmd+Enter` confirms, and there is no card confirm
  (`inline-confirm-placement.baseline.json` is empty).
- **A verb that loses work confirms on its button**: Delete, Delete permanently,
  Discard, Close run, Merge ("Merge #318 into main?"), Close pull request ("Close
  #318 without merging?"), Close branch, Remove from session, Abort rebase,
  Restore a backup, and a pull request review draft. A storage worktree's Remove
  keeps its detailed confirm in its own menu. Remove from session asks only when a kept
  folder goes too, because Undo does not bring that folder back.
- **A reversible verb runs at once with Undo**: Archive, Delete on an artifact,
  Mark done, Unlink, Stop tracking, deleting a saved command, Remove from this branch, deleting a diff note
  (Undo posts it again), removing a commit on Commits. Reversible removals never ask
  ([model.md](model.md#undo-operations)).

## Where the webview menu stays

Every object row answers right click with its object menu, never the webview's.

- A sidebar session row (Pinned and Sessions) takes the `session` kind through
  `PinnedSessionRow`. Archive from it keeps the focus on the next row, and Undo
  puts the focus back on the row.
- A terminal tab takes `terminalTab`, a Needs you card and the session title row
  `session`, an agent row on Activity, in the run graph and in a sent work line
  `agent`, and a note `captureLine`.
- A row whose object has verbs elsewhere takes that kind: a changed tree file
  `diffFile` like the diff file header, a review or fix comment row
  `reviewComment`, a Context question card `question`, a check run `checkRun`, a
  decision change `decision`, a switcher workspace `workspace`, and a central
  branch row the rail branch's `mount` from
  `useMountRowMenu` (one source, so status and host verbs match).
- A row with no verbs reuses the nearest object's kind (a GitHub issue row `link`, a
  worktree page row its branch's `mount`); a row with no object (a Done row, a
  folder in the changed tree, an Activity decision or history batch row) takes the
  generic `item`, whose only verb is the click, so no menu opens. An event, a meeting, a
  workflow and a terminal tab have a kind of their own. A link in rendered text
  gets Open link and Copy link.

The native menu stays in three places (`useNativeMenuPolicy`, `keepsNativeMenu`):

1. editable fields and the composer (a checkbox or radio is a row);
2. the terminal;
3. text selected before the right click inside a reading region
   (`data-reading-region`: `Markdown`, `TranscriptShell`, the workspace chat thread,
   `SourceView`, `DiffView`, `ArtifactDocument`).

A selection the right click made never counts (the policy reads it at the press),
and chrome never counts: rows are `select-none` through `ROW_HOVER`. Elsewhere the
webview menu and its Reload are suppressed, and a blank area opens nothing.

## Tests

- `__tests__/actions/menuParity.test.tsx` checks registry parity across surfaces;
  `stateMatrix.test.ts` pins, per kind and state on the real store, which verbs
  show, in which slot and why blocked; `kinds/*.matrix.test.ts` pins the same per
  kind.
- `__tests__/actions/handBuiltMenus.test.ts` fails on a hand-built menu outside the
  registry (against the `hand-built` section of `menu-shape.baseline.json`, which
  lists the non-object menus and only shrinks) and, with no allowlist, on a menu
  role written in `features/`, `app/` or `shared/`. The six listed menus are the
  branch header menu, the settings scope panel, the workflow editor band, the
  search hit actions, the storage artifact rows and the task picker.
- `kinds/mutationFeedback.test.ts` fails a new async diff or pull request action
  without `pendingLabel` or `doneLabel`. For every other kind it fails an async action
  with no `pendingLabel` that is not in a named list of exceptions, each with its
  reason (a fast local write, an open or copy, a form, an agent start or stop). The list
  only shrinks.
- `__tests__/actions/menusClaimARun.test.ts` fails a bound object whose `run` is not
  wrapped in `claimedRunOf`, a call of an action definition around the registry, and an
  `isRunClaimed` set anywhere but the controls hook.
- `object-rows-open-our-menu.test.tsx` right clicks every row type in its scenes and
  fails on a row that opens no menu.
- The second part of the same test scans every mock scene: each element that
  carries `data-row`, `data-session-row`, `data-select-id`, `data-list-grid-row`,
  `data-run-head`, `data-week-block` or `data-week-all-day` must ask the menu
  provider to open on a right click. It holds no baseline and starts at zero, so a
  new row type fails the build until it has a menu. A row marks itself with
  `data-row`. Scenes that draw a design primitive with no object, the setup wizard
  and the crash page are named in the test and stay out. `ObjectMenuDelegate`
  answers for a primitive that draws rows from a list (the calendar grid): it finds
  the row by its data attribute and asks for the menu of that key.
