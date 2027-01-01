# Requests on a host

> **Read this when** you create or merge a pull request or merge request, pick
> its base, find the one of a branch, or show who wrote it and its activity.
> **Not for** how often a request is read again, see
> [freshness.md](freshness.md), or how the Lead pushes, see
> [publish.md](../auto/publish.md).

## Create a request

Creating a request is safe to repeat. `createPrForSession` reads
`gh pr create`'s "already exists" answer and links the request it names;
`createMrForSession` first asks GitLab for the open request of the source branch
and links it instead of creating. Both return the number even when saving the
link or the `pr_created` event failed, and say so in a warning notification
(**Opened #14, but Goodboy could not save the link**); the refresh that follows
finds the request by branch. Bitbucket creates nothing from Goodboy.

### The base is a branch name

The base of a new request is the name of a branch on the host, never a remote
tracking ref. A mount can store its base as `origin/main` (the ref the diff and
history read), and `gh pr create --base origin/main` makes GitHub answer with a
list of blank shas. `requestBaseBranchOf` (`features/integrations/shared/`) is
the one place that turns the caller's base, the mount's base and the project's
base into a name: it asks `git_remote_names` for the remotes the repository has
and cuts a leading `<remote>/` or a `refs/remotes/<remote>/`, so
`upstream/develop` becomes `develop` and `release/2026` stays whole. If the
remotes cannot be read it falls back to `origin`. `createPrForSession` and
`createMrForSession` both use it, and so does every caller of them (the Branch
page form, the query bridge, the Scribe job). A new create path calls it too.
`createPrForSession` pushes the branch before it asks `gh`, and
`createPrFailureText` turns GitHub's refusal of a missing base, a missing head
or an empty range into one sentence that says what to do (`Couldn't open the
pull request: the branch isn't on GitHub yet. Push it and retry.`); any other
refusal keeps the host line.

## A merge carries the head the user reviewed

Every merge command takes `expectedHeadSha`, the head of the request as the user
last read it. GitHub and GitLab refuse a moved head themselves. Bitbucket has no
pin parameter, so `bitbucket_merge_pull_request` re-reads the pull request and
compares `source.commit.hash` first: there is a short window between that read
and the merge that the host does not close. Each refusal reaches the app as the
error kind `stale_head` (Rust `StaleHead`, TS `PullRequestPortError` kind
`stale_head`), whose message is `STALE_HEAD_MESSAGE`: refresh and review again.
The store refreshes the request after a `stale_head` so the page shows the new
head. A merge with no known head (a GitLab request read without `sha`) goes
through unpinned, and so do merges the query bridge makes for an agent, because
no one reviewed a head for them. The contract test in
`pullRequestPortContract.test.ts` runs a moved head against every host.

## The page speaks the host of the repository on screen

A workspace can mix hosts, a GitHub repository next to a GitLab or Bitbucket
one. The Branch page then speaks the host of the repository on screen: the noun
(`pull request` or `merge request`), the create flow, the checks and the review
counts come from the shown mount, never from the mount chat writes to.
`pullRequestViews` is keyed by session and mount for the same reason.

## Find the request for a branch

The same question gets the same answer on every host: look at every state,
prefer an open request over a merged or closed one, and among requests of the
same kind take the one updated last. GitHub asks
`gh pr list --head <branch> --state all` and picks in `resolvePrForBranch`.
GitLab asks `state=all`, newest first, 20 at a time and picks with
`pick_request_for_branch`. Bitbucket asks for the four states (`OPEN`, `MERGED`,
`DECLINED`, `SUPERSEDED`) sorted by `-updated_on` and picks with
`first_matching_branch`. Each pick has a test, so a lost link to a request that
merged can be rebuilt on all three hosts.

## Who wrote a request

`PullRequestState.author` is `{ login, avatarUrl }` or `null`, never a bare
string. GitHub branch reads ask `author{ login avatarUrl }` in the GraphQL
answer (`listPrsForBranches`). GitLab sends `author.username` and
`author.avatar_url`, Bitbucket `author.nickname` and the avatar link.
`gh pr view --json author` carries no address, so the activity list borrows the
address from a comment by the same login (`activityOf`) and shows a monogram
when there is none. A host with no address, a refused load or a late answer
shows the monogram on the hue of `personHueOf`. Every surface that names a
person draws `Person`, which reads `Someone` once when the login is missing.

## How the screens draw a request

The Overview of the Branch page (`features/branch/components/PullRequestTab/`)
reads no host. The rail sections (`ReviewersProperty`, `ResolvesProperty`), the
description card and the timeline (`Conversation`, fed by `activityRowOf` and
the plain comments of the port, `listComments`) take plain data: reviewers and
`ActivityItem`s (the type, `PullRequestActivity`, `activityRowOf`,
`activityFilters`, `pushLineOf` and `foldPushes` live in
`shared/components/PullRequestActivity/`). `checksSummaryOf` is the one place
that says `6 of 7 passed`.

The Tasks detail panels (`GithubPrDetail`, `MrDetailPanel`, `PrDetailPanel`)
draw the same rail through `HostOverview`
(`features/integrations/components/HostOverview/`), which reuses `ReviewerRows`,
`ChecksProperty`, `PeopleRows` and `PropertyField`. Each host maps its own
record to `HostRailFacts` (`githubPrRailOf`, `gitlabMrRailOf`,
`bitbucketPrRailOf`) and a row with no fact is hidden, never drawn as a zero. A
Tasks GitHub row holds the author and the closing references in its body only:
no reviewers and no check runs. GitLab fills reviewers from `reviewers` and the
approval state (an approver nobody asked is added as approved) and checks from
the head pipeline as one run named Pipeline. Bitbucket fills reviewers from the
`REVIEWER` participants and checks from the build statuses through
`checksSummaryOf`. `linkedIssuesOfBody` reads the closing references from the
description on all three.

The same three panels draw the shared Activity as a section above the
conversation. `hostActivityOf` (`features/branch/hostActivityOf.ts`) turns the
conversation threads the panel already holds into `ActivityItem`s: the opening
(hidden when the host has no creation time, as in a Tasks GitHub row), each
comment as a row with a face, and the merged or closed end. Every comment of one
bot folds into one row through `groupBotActivity`, the same function the Branch
page uses. These hosts send no commit list, so no push rows appear and
`foldPushes` has nothing to fold. The comment bodies stay in the conversation
below.

The review pane draws a host comment with `CommentBody`, the same role as the
pull request page and the diff, and its author row with `Person`
(`CommentDrawerAuthor`), so a comment of GitHub, GitLab or Bitbucket reads alike
in all three places.

## Branch push counts

The branch header counts commits ahead of origin through `branchPushFactsOf`, as
does the Push action. A branch with nothing left to push reads Up to date with
origin (`branchStartLineOf`). The request summary calls its total commits on
this branch (the Commits tab).
