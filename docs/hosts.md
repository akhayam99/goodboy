# Hosts

> **Read this when** you change what Goodboy does on GitHub, GitLab or
> Bitbucket, or add a fourth host. It says which page to open. **Not for** what
> an agent can ask a host through the bridge, see
> [query-bridge.md](query-bridge.md), or who may push or merge, see
> [publish.md](auto/publish.md).

Every fact that differs per host lives in one table, `HOST_CAPABILITIES` in
`packages/core/src/review-source/hostCapabilities.ts`, with one row per host.
The adapters and the pull request ports read the row. They never carry their own
copy of a merge method list, a url segment, a label or a noun.

## Pages

- [fields.md](hosts/fields.md): what a field of the row means, and the vendor
  page that proves it.
- [requests.md](hosts/requests.md): create or merge a request, its base, the
  request of a branch, its author and activity.
- [freshness.md](hosts/freshness.md): when a request is read again, the error
  kinds, a host that doesn't answer.
- [secrets.md](hosts/secrets.md): where a stored key may be sent, attachments,
  swapping a key.
- [cloning.md](hosts/cloning.md): setup clones a repository.
- [create-task.md](hosts/create-task.md): a thread or a mail becomes a task.

To add a host, follow [recipes/host-adapter.md](recipes/host-adapter.md) next to
the steps below.

## Where each adapter lives

- **GitHub:** The `gh` CLI. There is no Rust adapter for request data: Rust only
  runs `gh` under a bounded runner (`github.rs`, `gh_run`) and keeps the token;
  `gh_run` refuses any argument list that `src-tauri/gh-allowlist.json` does not
  name. `packages/core/src/github/` builds the `gh` commands,
  `githubPullRequestPort` adapts them.
- **GitLab:** The REST API with a personal token. `gitlab.rs` for calls,
  `gitlabPullRequestPort` and its transport in `apps/desktop/src` for the port.
- **Bitbucket:** The REST API with an email and a token. `bitbucket.rs` for
  calls, `bitbucketPullRequestPort` and its transport in `apps/desktop/src` for
  the port.

### The list of gh commands

`src-tauri/gh-allowlist.json` is the one list of `gh` command shapes.
`gh_allowlist.rs` reads it for `gh_run` and for the query bridge
(`query_bridge/github.rs`), which builds its own `gh pr` commands for agents
with its own `--limit` and field list and has each one checked against that
list. A `--jq` or `-q` filter is not free text: each shape names the exact
filters its callers use, so a filter that reads the environment (`env`, `$ENV`)
is refused. `gh_run` also refuses `--hostname`, `--input`, `GH_HOST`, a GraphQL
mutation that is not listed by name, and a working directory that is not a
registered project or session worktree. The only run mutation on the list is
`gh run rerun <run> --failed`: `--failed` is required, and a rerun without it,
with any other flag or on any other `gh run` verb is refused (`gh_allowlist.rs`
tests). Merge when green is
`gh pr merge <number> --auto --match-head-commit <sha>` with a method flag: the
number and the reviewed head are required, and `--auto` beside `--disable-auto`,
`--admin`, `--delete-branch` or `--repo` is refused (`gh_allowlist.rs` tests).
The two Git agent writes are
`gh api repos/<slug>/pulls/<number> -X PATCH -f base=<branch>` (`api-pull-base`)
and `gh api repos/<slug>/git/refs/heads/<branch> -X DELETE`
(`api-branch-delete`): the method is required and the branch must pass the same
name check as the marked action (the Rust check in `gh_allowlist.rs`,
`isHostBranchName` in core). A new `gh` call in `packages/core` needs a shape in
the file; `gh-allowlist-parity.test.ts` runs the core callers against it.

## Adding a host

1. Add the host to `PullRequestHost` in `packages/types`. The row table stops
   compiling until it has a row.
2. Add its row, then its adapters, reading the row for every fact.
3. Add its fake to the review source contract. The contract fails until the fake
   and the row agree.
4. Add its bridge verbs in `protocol.rs` and name them in `bridgeVerbs`. The
   parity test fails until the catalog and the row agree.
5. Add its line to each field of [fields.md](hosts/fields.md), with the vendor
   page it comes from.
6. Add its store step: a `refreshSession<Host>` that refreshes one mount through
   `refreshMountRequest`, one arm in `refreshMountRequests`
   (`store/slices/review-source/`), one entry reader in `mountFetchFactsOf`, one
   branch in `requestHostOfRemote` and, for review threads, one arm in
   `refreshMountThreads` that lists the comments through `refreshSourceThreads`.
   The sweep, the stage reason and the board signal read those, so nothing else
   in the store names the host.

## What keeps the table honest

- The review source contract
  (`packages/core/src/review-source/__tests__/reviewSourceContract.test.ts`)
  walks every row. A host with a fake source but no row fails, and so does a row
  with no fake.
- `hostCapabilities.test.ts` in the same folder checks each row against the
  capability flags, the labels, the url shapes and the merge method lists.
- The same test reads `apps/desktop/src-tauri/src/query_bridge/protocol.rs` and
  checks the bridge catalog against the row: every verb the row names must exist
  with the right access, a denied capability must have no verb, and the merge
  verb must take the parameter the row names.
- `packages/core/src/hostile-input.test.ts` and `hostile-input.perf.test.ts` run
  every exported parse, slug, sanitize, normalize and strip helper in
  `packages/core/src` on a hundred thousand characters of hostile input.

## A connection that fails

A disconnected linked record stays readable in the session with its provider
link. **Connect** opens [the connect frame](navigation/connect-frame.md) in its
place, and the record loads by itself after (`FocusedTaskBody`).

A Disconnect that fails leaves the connection row as it was and writes one log
row, "Couldn't disconnect GitHub", that ends on "GitHub is still connected." and
offers Retry (`IntegrationConnectedRow`). A Jira move that Jira refuses closes
the menu and logs "Couldn't move ENG-142 to Ready for review" with Retry
(`TransitionMenu`).
