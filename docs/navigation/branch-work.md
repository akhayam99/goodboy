# The Checks and Runs tabs

> **Read this when** you change the Checks tab or the Runs tab of the Branch page, a
> check agent on its row or how a run opened from it comes back. **Not for** the
> header step that starts a check fix, see
> [branch-page.md](branch-page.md#the-one-step), the chain from analysis to push,
> see [next-steps.md](../concepts/next-steps.md#failing-checks), or the list of runs
> of a session, see [runs-list.md](../workflows/runs-list.md).

## Checks

The checks of the pull request.

- **Before any agent**, a failing GitHub Actions row reads its log in place
  (`CheckLogInline` over the `readCheckLog` store action), the first failing check
  open on arrival, with Open on GitHub for the full log. A check of another service
  still opens on its host.
- **A check agent works on its check row** (`AnalyzedCheckWork`). Its result stays
  there with one button (`Review fix`, `Push`, `Retry` or `Analyze again`, from
  `checkRowResultOf`), and the Checks tab carries a live dot on every tab
  (`checkTabLiveOf`). One agent works per branch
  ([branch-page.md](branch-page.md#every-verb-does-the-work-where-you-stand)).
- **The words.** `checkItemWorkStateOf` turns the chain of an analyzed check into a word
  of `ITEM_WORK_WORDS`, and `checksWordOf` words the checks of the whole request, for
  every place that shows them. `useAnalyzedCheck` finds the fix of a check that ran again
  by its name.
- **No row jumps.** `useHeldCheckGroups` keeps each row in the group it had when the tab
  opened, for that session, branch and request.
- **`Run again`** sits on a failed or timed out GitHub Actions row of a live request
  (`useCheckRerun`, `checkReruns`). It runs every failed job of that workflow run
  (`gh run rerun --failed`). The state is kept per repository and workflow run, so
  each failed row of the run reads `Runs again` until GitHub answers or 90 seconds
  pass, and a second press asks nothing. A newer job of the same run is a new
  failure. A refusal shows its reason on the row, which stays red. Next's Rerun goes
  through the same door.
- **Other hosts.** A GitLab or Bitbucket session reads its checks through the same
  five states once its host's `canReadChecks` is on (GitLab: the jobs of the head
  pipeline, a job allowed to fail counts as skipped; Bitbucket: its commit
  statuses). A token that cannot read pipelines gets the denied notice with
  `Give it access` and `Check again` (`ChecksDeniedNotice`). While it is off the tab
  says Goodboy does not show that host's checks yet (`checksViewOf`).

## Runs

The last tab (`work` in the address and in the code) holds the runs that worked on
the branch as one list (`BranchWorkRuns`, over the branch group the session page
draws for this mount, `branchGroupKeyOfMount`), so the two can never disagree. It
draws from the runs alone: it waits for no question and no artifact.

- A row is a dot, the title, a state word, an age and one verb
  (`BranchWorkRunRow`). A Lead is a row like any other run; its agents are on its
  own page. The order is the session's (`sessionRunsOf`): the runs that need you,
  then the ones working, newest first.
- A run that needs you shows its reason as the verb (`BranchWorkRunVerb`, from
  `branchRunNeedOf`): `Answer` when an open question of that run waits, with the
  question text as a second line under the title, else the run's own verb
  (`Continue` or `Start`, whatever `SessionRun.verb` holds) when it offers one,
  else `Review`.
- Finished runs fold under `N finished`, and archived runs fold apart under
  `N archived`, last (`branchGroupRunsOf`, which also feeds the group counts and
  `branchGroupShownCountOf`). An archived row keeps its row menu, so `Restore`
  is on it. A branch whose runs are all archived shows only that fold. Artifacts
  and questions are not on this tab.
- The tab reads the Leads of the session when the store has none (`useBranchWork`),
  so an older or finished Lead is listed even when no other page read it. A Lead
  that worked on two branches is on both, once each
  ([runs-list.md](../workflows/runs-list.md) has the membership rule).
- The tab loads the session's open questions when the store has none
  (`useBranchWork`), so a reload on this page still reads `Answer`.
- The rows show no branch and no `Also on` chip, since the tab already is the branch.
- With no run the tab says `No runs on this branch yet`.

### The count

The tab count reads `branchWorkCountsOf` (runs only), which still counts the Lead
as a run, so it equals what the board cell of the same branch reads.

- In warning: the runs that need you.
- Else the runs working (info).
- Else no number.

### One registration

The tab body comes from one registration module of the session feature,
`branchWorkTabRegistration` (`useWork` and `render`, typed by
`BranchWorkTabRegistration` in `features/branch/branchWorkTab.ts`), which
`useBranchTabFacts` and `BranchWorkBody` import directly.

- The tab is always available: a missing registration is a build error, not a
  state the page handles. Past that module the Runs tab adds no import of the
  session feature's components or hooks.
- `useBranchTabFacts` reads it once per page for the badge and the body. The body
  draws as soon as the runs are known.

### Leaving and coming back

- A run or an agent opened from this tab, by a row or by a row menu action, marks the
  new history entry with `Focus.runGroup` (`useMarkBranchWorkLeave`, written on the
  entry as it lands, not through `amendFocus`, which would sync that entry to the
  page still showing). So Scripts keep the mount the run was opened from
  (`selectPlaceMount`). Back is a history step to this tab, at the same row.
- `Answer` goes to the question's tile on the Overview, scrolled into view and
  focused (`openQuestion`, `questionFocusTarget`), and Back returns to this tab.
- Back also reopens the `N finished` or `N archived` fold that held the row you
  left and scrolls to it (`useRowReturn`).

### Other branches

- `Open branch` on a session page group and a run's branch chip land on Runs
  (`openBranchWorkTab`), on the path the Branch page knows for that mount id
  (`sessionProjectMounts`), so a row with no worktree path never opens the fallback
  branch. A group, chip or series row whose mount the page does not know draws no
  `Open branch` (`branchPageMountOf`).
