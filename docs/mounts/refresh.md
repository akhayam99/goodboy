# When a mount reads its request and its status again

> **Read this when** one branch still shows its old request, push count or status
> after a push, a merge, a switch or an agent's turn, or you add a git action that
> changes one. **Not for** the timed reads over all sessions, or a host that does
> not answer, see [freshness.md](../hosts/freshness.md).

- **A row reads its request from `mountGithub`, and every git action refreshes
  it.** `refreshSessionPr` fills the entry per mount
  (`gh pr list --head <branch>`). Creating, merging, closing, reopening, marking
  ready or draft and editing a request refresh it forced. So do a push
  (`pushBranch`, the one store verb the header, the suggestion, the resolve
  push, Auto and the history family share, and which also re-reads that
  worktree's status so the ahead count drops at once), a history push (rebase or
  rewrite) and a branch switch on any mount. Changes made outside the app (an
  agent that ran `gh`, a terminal) are caught cheaply: `recheckSessionMounts`
  runs when an agent turn ends and when the window regains focus
  (`useSessionFocusRecheck`, debounced 400ms, current session only). It makes at
  most one refresh per mount, skips a mount that is loading or whose request
  merged or closed, and skips a mount fetched in the last 5s (turn end) or 60s
  (focus). The five-minute sweep (`sweepRequests`, run by `useGithubPolling`)
  and the PR watch are described in
  [freshness.md](../hosts/freshness.md#the-sweep). When a sweep
  holds two or more GitHub mounts of one repo, it reads every branch of that
  repo with one batched `gh api graphql` request (`listPrsForBranches`, 20
  branches per request, behind the `gh_run` allowlist) and hands each mount its
  answer; if that request fails, each mount asks on its own. The sweep's timer
  and its visibility sweep skip mounts already fetched with no request, so only
  the recheck finds a PR opened outside the app. There is no faster global poll.
- **The push count re-reads with the request.** Every push surface (the
  suggestion, the branch word, the sync control, the Diff's `Push branch`,
  Rewrite history's on-origin commits) reads one state, `branchPushStateOf` over
  `worktree_status`, which compares HEAD with the branch's own
  `<remote>/<branch>` ref ([traps.md](../traps.md)). An in-app push or history
  push re-reads the worktree status at once (`refreshWorktreeStatuses`).
  `recheckSessionMounts` re-reads the session's worktree statuses first, on turn
  end and on focus, with or without GitHub, so a push by an agent or a terminal,
  which moves the shared tracking ref, clears the count. A push from another
  clone does not move that ref: when a request refresh returns a head sha that
  differs from it, `syncBranchRefToPr` fetches that one ref
  (`worktree_sync_branch_ref`) and re-reads the status. No other fetch runs. The
  command answers `updated`, `unchanged` or `failed` with git's message
  (credentials redacted): a failed fetch is never read as "nothing changed".
- **Refresh re-reads a session on demand.** The header's Refresh button (before
  Archive and Delete, hidden on an archived session), ⌘R and the palette's
  `Refresh session` run `resyncSession`: mounts and branches from disk, the
  local branch and worktree status caches, linked work items, and every provider
  request and the review threads of the open session forced, all through
  `sweepRequests` for that session. The glyph pulses in place while it runs
  (`sessionSyncing`), the page stays live, and a failure raises an error
  notification with the provider's message.
- **A GitLab row reads the same facts as a GitHub one.** `refreshSessionMr`
  fills the `gitlab` entry of `mountRequests` per mount and, for an open merge
  request only, reads it once more (`gitlab_get_mr`: the head pipeline and the
  merge status) with its approvals (`gitlab_mr_approval_state`), at the cadence
  of the refresh and in no loop of its own. `mapMrToPullRequestState` turns them
  into `checks` (`success`, `failure`, `pending`, or null with no pipeline),
  `mergeable` (false on conflicts, null while GitLab is still checking) and
  `reviewDecision` (`approved` once approvals are met, otherwise
  `review_required`; GitLab has no changes requested), so the sidebar glyphs,
  the readiness and the Board read a real state. A failed extra read leaves the
  fields null and never fails the refresh.
- **A finished worktree is one whose request merged or closed**
  (`isCompletedRequest` in `buildMountRows`, `mountRowModel.ts`). Ancestry never
  decides it, so a row never moves when its worktree status arrives.
