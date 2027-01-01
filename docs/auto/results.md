# What a child result holds

> **Read this when** you change the verified facts of a Lead child's result:
> the files it changed, the checks Goodboy ran on it, whether its branch moved
> online, or the outcome line every Auto message starts with. **Not for** how
> the result card draws them ([children.md](children.md#what-the-agents-reported))
> or the push that may follow ([pushing.md](pushing.md)).

A writer's verified facts live in `result_json.verified`. A read-only role gets
no committed diff, no checks and no `remote`; its changed files are
`unattributed`. A change outside the job is never a failure: see
[Outside the job](#outside-the-job).

## Changed files

`verified.changedFiles` lists what a writer attempt changed, committed work
included. `attributeChanges` (`packages/core/src/auto/attribution.ts`) starts
from the status snapshots at launch and settle and adds the tree diff between the
launch head and the settle head (`readCommittedFilesOf`, port
`readCommittedFiles`, the `worktree_diff_range` command; `pathsOfPatch` lists
both sides of a rename).

- The diff compares trees, so history rewritten to the same tree lists nothing. A
  head that did not move skips the read.
- An unreadable diff falls back to the status files with `isComplete` false.
- A read-only role's change is noted, not failed ([Outside the job](#outside-the-job)).
- The list is capped at 50 files; the backstop reads the whole list
  ([launch-guard.md](launch-guard.md#at-the-end-of-an-attempt)).
- `verified.changedLines` is the number of added and removed lines of the same
  committed diff (`changedLinesOfPatch`). Only a writer gets it, and it is left out
  when the diff cannot be read. The Reviewer floor sums it
  ([reviewer.md](roles/reviewer.md#when-a-review-pays)).

### In a folder

An agent in a folder ([projects.md](projects.md#a-project-that-works-in-its-folder)) has no
branch to compare, so `folderAttributionOf` reads the saved turn of each of its runs
(`readRunChanges`, store action `readFolderTurnOfRun`), with git in the folder or without.

- Several runs count as one change per file, from the first text to the last
  (`netFolderChangesOf`). Files that were already changed before the run are not in it.
- Lines are counted with `textChangesOf`, the function Changes uses. `changedTotals` covers
  every file, also past the 50 of the list.
- The list reaches the file rules (`landingRefusalOf`) and [Outside the job](#outside-the-job).
- One run that was not saved makes the list unknown: `isChangeListUnsaved` is true and the Lead
  reads "The list of changes could not be saved", never that nothing changed.
- No check runs, `remote` is empty and there is no end head.

## Outside the job

After each attempt the app sorts the changed paths by file kind (`kindOf`: code,
tests, docs, config, history) and compares them with the kinds the job may touch
(`JOB_KINDS`, `scopeVerdictOf`). It reads paths only, never the task text. Paths
outside the job are not a failure:

- For every job but git, the files stay where they are and the result notes
  them: the app restores and deletes nothing, because no View or Apply card
  exists yet to hand the change back, and the folder may be shared with a
  writer. The outcome is unchanged and the checks run on the folder as it is.
- A `git` job is not checked here.
- `verified.setAside` keeps the paths with their kind and owner job and a
  handover naming the jobs that own the paths; `isRestored` is false and `patch`
  is empty. The Lead reads it as one line ("it changed 1 file outside its job").

## Checks

`verified.checksRun` holds the verdict of the scripts the user ticked as Auto
checks (`green`, `red`, or `not_checked` with a `reason`) and the `commit` they
ran on; `verified.checks` has one `harness` row per script. The outcome stays
`completed`. `checksVerdictOf` and `checksTextOf`
(`packages/core/src/auto/checks.ts`) own the verdict and its one line ("Checks
green: typecheck, lint", "Not checked: timed out"). `unknown` and `timed_out`
never read green. A card says **Not checked** only when a ticked script could
not run; with `none_ticked` it says nothing, because the tick is a setting and
not a fact about the run. "App ran" prefixes only a green or red verdict.

| `reason`        | When                                     |
| --------------- | ---------------------------------------- |
| `none_ticked`   | No script ticked                         |
| `check_missing` | A ticked script the branch does not have |
| `timed_out`     | Past `AUTO_CHECK_TIMEOUT_MS` (5 minutes) |
| `tree_moved`    | The head or tree changed around the run  |
| `tree_dirty`    | Uncommitted changes                      |
| `not_available` | No end head                              |

A script is ticked next to its pin in the project settings (`toggleAutoCheck`,
key `scripts.autoChecks.<projectId>`, a JSON array of `scriptPinId` ids). Toggles
of a project run in one keyed queue, so two quick ticks keep both and a failed
save keeps the old selection. A ticked script the branch lacks is never dropped:
`listAutoChecks` returns it under `missing` (`missingCheckName`), nothing runs,
and `missingChecksOf` gives one `unknown` row per script ("Not checked: not on
this branch: lint").

### Running

`finishAttempt` calls `verifyAttempt` before the settle, only for a writer that
ended ok and closed with `done`.

1. The run is pinned to attribution's end head (`expectedHead`), so a run that
   waited while the head moved reads `tree_moved` and runs nothing.
2. `runAutoChecks` refuses a dirty tree (`tree_dirty`) and runs the scripts one
   by one through the `listChecks` and `runCheck` ports, which reuse the Scripts
   runner (the runs show in the Run menu of the terminal). Exit 0 is `pass`, a positive code
   `fail`, a run that could not start `unknown`.
3. It reads the snapshot again; a different head or any change reads
   `tree_moved` and drops the results.

A script past the timeout is cancelled and reads `timed_out` only once its
process ended. One still alive 30 seconds after the stop marks its worktree, and
every check there reads `unknown` until it ends. Runs on one worktree path share a
keyed queue, the settle's and the rerun's alike.

**Retry checks** (`rerunChecks`) reruns against the recorded `commit`, offered only when `canRerunChecks`
(a commit known, something ticked, the tree was not dirty). A moved head, a dirty
tree or nothing ticked refuses with a sentence and keeps the old verdict.
Otherwise `patchAutoDelegationChecksStatement` and
`patchAutoAttemptChecksStatement` rewrite delegation and last attempt in one
transaction guarded by generation, so a late rerun writes nothing. A `red`
verdict holds the publish ([pushing.md](pushing.md#the-gate)).

## Remote watch

A push that slipped through is seen, not stopped.

1. When a writer attempt launches, first or resumed (`launchChildren.ts`,
   `attemptToLaunch`), `readRemoteHead` reads the branch's online sha
   (`worktree_remote_head`, `git ls-remote origin`) and `attemptBaseline.ts`
   stores `baseline_json.remote` (`sha`, `absent` or `unknown`).
2. At the settle `finish/attributionOf.ts` reads the branch recorded at the start again,
   and `remoteVerdictOf` (`packages/core/src/auto/remoteWatch.ts`) writes
   `verified.remote`: `unchanged`, `moved` or `unknown`, with branch, before and
   after.

- A failed read on either side is `unknown`, never `unchanged`; a branch that
  appeared or vanished is `moved`. No `origin` reads `unknown`.
- Attempts with no recorded baseline carry no `remote`. Failed and joined
  attempts (`failAttempt.ts`, `join.ts`) are not read.
- The outcome does not change. The card and the digest (`renderDelegationResult`)
  say the branch changed online, or could not be checked, and nothing for
  `unchanged`.

## The envelope

What the Lead reads of a child is `ChildEnvelope` (`core/auto/envelope.ts`),
stored in `declared.envelope` of the result and written by `parseChildClosing`:

- `verdict`: `ok` or `not_ok` from `verdict="not_ok"` on the closing line (absent
  means ok), `blocked` for a return.
- `said`: the outcome line, 100 characters.
- `needs`: the request of a return, the blocking question, or the `needs:` line a
  not ok child writes after its notes, 200 characters.
- `notes`: the three prose lines after the last outcome line, 120 characters
  each, bullets removed. What the child wrote before it is not read.

A child that wrote no outcome line has no envelope: the Lead reads "no verdict"
and 1,200 characters, head and tail. A nudged child whose reply has no outcome
line reads the same, on the merged earlier report and reply. One whose reply has
an outcome line keeps its envelope, with its earlier report as a first note.

`renderDelegationResult` draws `verdict ok: <said>`, `needs:` and `note:` lines
(`reportLinesOf`), then the app facts: changed files, checks, publish. Red checks
or a failed run turn the word into "not ok" whatever the child declared. A stopped
agent keeps no envelope. A stored envelope that is missing or malformed reads as
"no verdict" with 1,200 characters of the summary: its head and its last lines. The stored summary
keeps the outcome line (it was stripped before). The kickoff asks for the line and
the notes (`OUTCOME_EXPECTED_NOTE`).

Changed files carry `added` and `removed` line counts, read from the committed
patch of the attempt (`patchLineCountsOf`); a binary file counts as a file only.
`changedLinesOfPatch` is the sum of those counts, so `changedLines` and
`changedTotals` come from one parser.
`verified.changedTotals` sums files, added and removed over the attempt's files.

Impact's **Green first time** reads `verified.checksRun.verdict`,
`verified.changedTotals.files` and `verified.changedLines` in SQL
(`getModelOutcomes`), so renaming one empties the column with no type error.

## A move to another provider

`failovers` in the envelope holds one line per time the helper moved to another
provider, written by `failoverLineOf`. `renderDelegationResult` prints them under
the "ran on" line, so the Lead reads that the work moved and why in the result
that settles the delegation. The Lead asks the person nothing about it. See
[providers.md](providers.md#a-provider-that-stops-mid-work).

## The outcome line

Every message that ends a child's work starts with one
`<<outcome>>text<</outcome>>`, at most `OUTCOME_MAX_CHARS` (100); every kickoff
asks for it (`OUTCOME_EXPECTED_NOTE`). The Lead writes one only to answer a
question about the state of the work. A turn of the Lead that only decides is one
line of at most 120 characters, a turn that answers the user at most 5 lines
(`READING_ORDER_RULE`).
`packages/core/src/context/scanOutcome.ts` is the one reader of the marker. On it,
`core/auto/outcome.ts` builds the rest: `parseOutcomeLine` takes the last block,
`stripOutcomeLine` removes the blocks from the prose, `outcomeLineOf` decides the
line shown. `stripControlMarkers` uses the same reader, so a title, a preview and
the prose hide the same text.

Markers are read tolerantly, because models mistype them: an `outcome` word
led by up to six `<` or `/` and closed by up to three `>` is a marker, a slash
makes it a close, a second open ends the block, a stray close is dropped, and an
open with nothing after it hides the rest. A marker may carry attributes
(`<<outcome verdict="not_ok">>`), with any quotes or none, up to 600 characters:
they belong to the marker and are never shown, also while the stream is cut in
the middle of one. The scan is one linear walk. `AssistantText` strips the
outcome before other markers.

The model never overrides the facts: red checks give "Checks failed: n", and a
failed, declined or put back push gives `publishTextOf`'s "Not pushed" text. With
no line the outcome word shows ("Done", "Failed: reason"), and with neither, no
line. The tone is data (`success`, `danger`, `warning`, `neutral`).
