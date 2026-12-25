# Next steps

> **Read this when** you add a suggestion kind, change how a move is ranked,
> dismissed or undone, or change where a suggestion shows. **Not for** the rows
> of the Activity feed ([activity.md](activity.md)) or the words of a label
> ([vocabulary.md](vocabulary.md)).

One engine, `deriveNextSteps` (`features/suggestions/`), decides everything the
app suggests doing next. Nothing else derives a suggestion, and every surface
calls the same `useSuggestionActions` resolver, so "Continue" does the same
thing on the board and in the overview.

## A move

A suggestion is a **move**. `deriveNextSteps` takes one `signals` object
(`NextStepSignals`, `features/suggestions/nextStepSignals.ts`) and returns
`NextMove` values, so it runs for any session with no mounted view. A move
carries:

- a **reason** in words. `moveOf` drops a move with none.
- its **evidence**: log lines of a failed check, the files of the last turn, the
  command, how long an agent is quiet, or **Open on** a host for a check outside
  GitHub Actions
- its **place**: the tool that acts and the mount it acts on
- **completesWhen**: what ends it
- a **group**: moves that unblock the task first, then moves that carry on, then
  upkeep. Upkeep shows one move, only when nothing else is left
  (`keepOneUpkeep`).

Each suggestion also has a **band** (0 waits on you, 1 unblocks, 2 ships, 3
improves), a **why** (its second line), a **fingerprint** (kind, object, trigger
version) and a **target key** (the object it is about). `dedupeByTargetKey`
keeps one per target key, the lower band.

### Freshness

A move built from a pull request read is never hidden for being old. Its `read`
is `fresh` within eight minutes (longer than one poll round) and `stale` after
(`isFresh`). A stale move says **Checked 12m ago** with **Recheck**. A mount
that was never read has no move at all: see Waiting for the read.

### Waiting for the read

A move that depends on remote facts waits for the read; a skeleton holds its
place; a failed first read offers a retry, never guessed moves, and a failed
later read leaves the cards as they were. `useMountReads`
gives each repo mount one of three states from `mountReadOf`: reading, read or
failed. A mount is read when its git push state and its pull request read
(GitHub, GitLab or Bitbucket) both landed, or, for a GitHub mount only, when GitHub is not connected, or
when it has no remote, which is a definitive answer and never a failure. It is
failed when a read errored or did not finish within six seconds, counted per mount, and only when that mount
was never read: a pull request read that landed once stays the last known state while a newer read runs or
fails, and its moves keep their age through **Checked 12m ago** and **Recheck**. An answer that lands after the
six seconds clears the failure by itself. While a
mount is reading or failed, `deriveNextSteps` drops every move built from its
pull request, push, merged or checks facts (push, open PR, fix checks, rerun
check, run failing test, next script, rebase, cleanup, unmount, retry, review).
Moves that need no mount fact (questions, command approval, sign-in, resume)
show at once. Next draws a `SkeletonRow` while any mount reads, and one row
**Read the branch again** per failed mount, which re-runs the pull request read
and the git status and shows the skeleton again until they answer. The branch
board draws the same skeleton or a "Couldn't read the branch" line where it
would have drawn a state word, and never a "No pull request" guessed from a
read that has not landed.

The menu of a mount is looser than Next. Its Push, Rebase, Open changes and Edit
commits stay drawn when only the pull request read failed or ran past the six
seconds, since git alone decides them; Create PR and Delete branch stay hidden until
the host answers. See [Context menus](../navigation/context-menus.md).

The Not now and demotion outcomes are not a slow fact. They are read with the
entry of the session (`sessionNextStepOutcomes`, `sessionDismissedNextSteps`),
and the Overview waits for them, so a card you put away is never drawn and then
removed, and a revisit paints them from the store.

When a move ends, `nextSettleState` (`useSettledMoves`) leaves one quiet line for
two seconds, only where a source says so (the pull request read). A move put
away with **Not now** leaves none.

## Acting and dismissing

A suggestion you acted on, or put away with "Not now", does not come back for the
same fingerprint, for good:

1. Every act or dismiss writes a `next:<kind>` row to `nudge_events`
   (`useNextStepOutcomes`), with the fingerprint in its `contextJson`.
2. `dismissedFingerprintsFromEvents` (`nextStepOutcomes.ts`) reads them back with
   no time bound, so a reload does not bring back what you dismissed.
3. `recordNextStepOutcome` and `revertNextStepOutcome` read the rows into the
   store again once the write landed, also when the session is no longer on
   screen, so a grouped card such as open-pr moves to its next branch on **Not
   now** and back on **Undo**.

It returns only when the trigger changes and the fingerprint with it (new
commits, new red checks, a new plan).

Three "Not now" on one kind in a session within 14 days, with no acceptance
between, move that kind behind everything else (`shouldDemote`,
`nextStepGates.ts`). It is the engine's only learning, reads the session's own
history, and resets the moment one of that kind is accepted.

### Undo of Not now

**Not now** registers an `undoable` operation on the app undo stack
(`useSuggestionRunner`): the toast says Dismissed with **Undo**, and ⌘Z (Ctrl+Z
off macOS) restores dismissals in reverse order. It yields while a text field
has focus.

1. Undo deletes the dismissal's `next:<kind>` row (`revertNextStepOutcome`,
   `deleteNudgeEvent` in `packages/db`), waiting for that write if still in
   flight.
2. The suggestion shows again only after the delete succeeded. A failed delete
   reports the error, and ⌘Z can retry.
3. The operation drops once the Next slot unmounts (`isCurrent`).

A dismissal that carries an outside decision (`onDismiss`: a project proposal,
**Close branch**) is not undoable and shows no toast.

## Where a suggestion shows

- The overview splits the moves once (`overviewMovesOf`): Needs you, then the
  first three in Next (`MoveCard`), then the branch rows, where a suggestion is
  the row's main verb (`BoardRowAction`, from `cardsByRowId`). The Decide and
  Fix groups come first, Update and Ship after.
- A row has the main verb, an optional second verb and **⋯**, which holds **Not
  now** and the alternatives. Only the top move of Needs you, or the first of
  Next when nothing waits, carries a filled primary. Which of the two it is
  follows what the page held at first paint, so a move that lands later never
  takes the look from a card already drawn; every other verb takes the
  `secondary` look of its intent (`actionButtonLookOf`).
- A short visible verb (`shortLabel`) sits over the full `label`, which stays the
  accessible name.
- A primary that starts an agent takes the role icon and color of its
  `agentKind` (`agentKindPalette`, the role picker's source); others keep the
  `SUGGESTION_ICONS` glyph with the band tone. Hovering an alternative previews
  its role on the glyph.
- The **⋯** menu is the `suggestion` kind of the action registry
  (`features/actions/kinds/suggestion.ts`). `useActionCardActions` builds its
  target from the suggestion and `agentKind`, not from closures of
  `useSuggestionActions`. `useSuggestionRunner` wraps each alternative with
  `track`, so the primary and the menu are held while one runs.

### Per-branch gating

The pull request cards (fix checks, open PR, push) wait per branch: `isMountBusyOf` hides a card only while an agent with that
`Agent.mountId` runs. An agent without a mount gates them only when the session
has exactly one mount; with two or more it gates none, because nothing proves
where it writes. The rebase title names the folder, or the branch when mounts
share a folder (`mountLabelOf`); the open-pr title always names the branch.

### One place for each offer

- Next never offers what an Activity row already offers for the same run.
  `isOfferedByActivity` (`features/suggestions/isOfferedByActivity.ts`,
  exhaustive over the kinds) runs before `dedupeByTargetKey`: the hint that
  starts a run stays, its follow-ups live only on its row.
- **Continue all** after a restart stays, because no row resumes several agents.
  A failed agent's **Retry** stays, because its row has none.
- A permission has one place in the overview, the **Needs you** callout. Its
  approve-tool suggestion stays out of Next; a second blocked agent the callout
  does not name still shows there.
- The answer-open-questions suggestion counts only questions the Activity does
  not show. With one, **Answer** opens the asking agent at it
  (`useOpenAgentQuestion`); with more, the questions view.

## The kinds

Twenty-four kinds ship, in `SUGGESTION_KINDS` (`features/suggestions/types.ts`).

### You and the agents

- answer open questions
- approve a pending permission (opens the agent's chat)
- sign back in after `auth_required` (`openSettings`)
- **Continue all** for every agent a restart stopped (band 0)
- retry the last standalone agent that failed
- **Ask the Implementer what blocks it** (`ask-agent`: quiet from 5 to 30
  minutes, then Needs you takes it)

### Runs and plans

- run a ready plan. Accepting it raises the Follow toast every start uses
  (`planRunToast`, `docs/navigation/model.md` Follow toasts).
- continue with a workflow once a standalone scout or generic agent finishes
  clean with a goal and no workflow attached (a discarded run does not count).
  "Set up" attaches the workspace's first library workflow with the session's
  goal in one click; it is never a goal-aware pick.

A failed workflow step has no suggestion: its Activity row carries **Retry
step**.

### Checks

- analyze a pull request's failing checks ([Failing checks](#failing-checks))
- **Run the failing test** (`run-failing-test`: a GitHub Actions check fails,
  its log names a test file, the project has a `test` script)
- **Rerun** a check (`rerun-check`: the job log says it timed out; it runs `gh
run rerun <run> --failed`, the one rerun shape in `gh-allowlist.json`)

The `checks-log` slice reads a failed check's log once per check
(`readCheckLog`).

### Branches and pull requests

- fix review conversations. The "Fix N" card never starts an agent: it sends a
  `fix` request (`requestReview`) and opens the **Fix comments** drawer with
  those comments checked. N comes from the fixable part of `reviewTally`
  (`useFixableThreadIds`), so every host counts alike.
- rebase a project. `rebase-project` also carries a stopped rebase, with the
  conflicting files, above **Rerun**.
- push unpushed commits on a clean worktree, counted against origin by
  `branchPushStateOf`: `Not pushed yet` when origin has no copy, and `Branch
diverged from origin` with **Push over origin** when origin moved on its own,
  and `Review history` beside it (`pushOverOriginAction`)
- open a pull request once a mount is pushed, ahead and with none yet
- **Merge … in order** for a series of two or more open pull requests on hosts
  that let Goodboy pick the merge method (`merge-series`,
  `seriesMergeSuggestionOf`)
- review the changes once a standalone implementer finishes clean
- move a tracker item to Done ([integrations.md](integrations.md#the-tracker-follows-the-merge))

### Folders and upkeep

- add a proposed project (`mount-project`, which says `asked 2 times` and moves
  up when an agent asked more than once)
- the next script after a turn (`next-script`: a changed migration, lockfile or
  schema, `nextScriptRulesOf`)
- **Unmount** a folder no turn touched for seven days (`unmount-folder`)
- close a worktree (`close-worktree`: a merged pull request at once, or a clean
  worktree with nothing to push, no pull request and no change for seven days)
- **Archive this session** once its branches are merged or closed and nothing is
  live (`archive-session`, `archiveSuggestionOf`)

### Rules for single kinds

- **Open a pull request** is one row per session (`openPrSuggestionOf`), titled
  with the branch because a compact row hides the why. It leads with the branch
  whose Scribe text is under way, then the most commits ahead, then project and
  branch name, skips a branch put away with **Not now**, and lists every branch
  without a pull request in **⋯** once there are two.
- Next ships a branch in two steps and no more: **Push**, then **Open pull
  request**. The pull request card appears only for a branch known to be
  pushed: its push state is in sync or behind origin, so a dirty tree, an
  unloaded status, a check fix still on the local branch and a folder that is
  gone offer none (`deriveNextSteps`). It asks Scribe for the text and opens the
  pull request ready for review, never as a draft, so there is no mark-ready
  step (`openPrActions`). **Edit text** opens the branch's pull request tab,
  where the Scribe text is editable. While Scribe writes, the card shows
  **Stop**, which stops that writing and keeps nothing; a stop during the start
  of the agent also stops that agent and sends it nothing (`requestScribe`). A
  failed text or a failed create keeps the card, shows the reason on its failure
  line and relabels the button **Retry**, which asks Scribe again
  (`scribeRequestOf`).
- Every action that takes time has a **Stop**. **Push** shows it while the push
  runs (`pushActions`). **Open pull request** shows it while the push and the
  `gh pr create` run (`openPrActions`, status `creating`). Both hold one key
  (`push:<mount>` or the Scribe key) from `beginCancellable`; Stop sends its id to
  `proc_cancel`, which kills the process group of the running `git_push` or
  `gh_run` ([architecture/git.md](../architecture/git.md) → Stopping a push or a
  create). A stopped push leaves the branch as it was on the remote or fully
  pushed, and a stopped create returns the card to **Open pull request** with the
  text kept. A stopped push fetches the branch once, so a push the server already
  took reads as pushed; a stopped create reads the pull request again, so one that
  was created before the kill lands shows as opened. If either read fails, a
  warning says so. The card still returns to **Open pull request** and never to
  **Retry**, so a stop never costs a new Scribe run. After the first click the **Stop** reads busy until the
  stop settles. A Stop that lands before the process started is sent again until it
  is heard, and one that lands after the process ended does nothing. **Stop**
  shows only where this window holds something to stop, so it is absent while
  the card edits an existing pull request and in a window that does not run the
  create. A stop before the remote has the branch raises no warning. A stop starts
  no other action, and it is not a failure, so no failure line shows. A failed stop
  says "Couldn't stop" and why. On Windows the Stop cannot end the process: the
  push or the create finishes as usual.
- Merging is not a Next step. It happens on the pull request page, when the
  user chooses, and no kind merges by itself. Once the pull request is merged,
  **Remove the worktree** and **Archive this session** stay optional
  suggestions: each runs only on its own click and none chains into another.
- close-worktree arms a confirm on the row; every other kind runs on one click.
- Push and open-pr act on the mount their suggestion names, never the session's
  active mount.

### Command safety

A discovered script with no outside text runs on the click. A command with text
taken from a log (the failing test), or a destructive script (`migrate`, `seed`,
`deploy`, `clean`, `reset`, `drop`, `push`), is written in the worktree's
terminal prompt and waits for Enter (**Add to prompt**). A test name from a log
is quoted (`shellQuote`). Nothing runs without a click.

## Failing checks

A check analysis agent has `sourceKind` `failed_check` and keeps the check URL in
`sourceCommentUrl`. The latest non-deleted agent for that session and URL owns
the check row status; its transcript owns the finding and **Proposed fix**. The
source type is in `packages/types/src/workflow.ts`, the selector in
`apps/desktop/src/store/slices/agents/selectCheckAnalysis.ts`.

The fix's commit comes from the repository, not the transcript.
`readCheckFixCommit`
(`apps/desktop/src/store/slices/check-fix-commits/readCheckFixCommit.ts`) takes
the newest commit on the mount branch made after the fix started, and
`selectCheckChain` turns it into `fixed-local` (not pushed), `fixed-pushed` or
`fix-failed` (no new commit). The transcript's `commitOf` stands in only when the
repository cannot be read.

1. The Next card is only the first hint, **Analyze**
   (`apps/desktop/src/features/suggestions/fixChecksSuggestionOf.ts`).
2. Once the Debugger runs, its one Activity row, "CI fix · check · #318", opens
   the Debugger drawer.
3. **Start fix** and **Push** (`pushCheckFix`) sit on the Overview cards, which
   pass `isActivityShown` false. The palette and the composer cards drop them
   through `isOfferedByActivity` and hide the plain push card for that branch.
4. The hint comes back only to start something new: **Analyze** after an
   analysis without a fix, **Analyze again** when the check still fails after the
   push.

The generic **Review the changes** card never fires for a `failed_check` agent.
