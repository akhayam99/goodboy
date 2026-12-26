# The Pull request tab

> **Read this when** you change the first tab of the Branch page: the list of what to do, the side column, the description, the Activity, the branch start page or the create pull request form, on any host. **Not for** the header step ([branch-page.md](branch-page.md#the-one-step)) or the Comments tab ([branch-comments.md](branch-comments.md)).

The pull request itself, on the 960px column
(`features/branch/components/PullRequestTab`): the list of what to do, then the reading
column (description and Activity, at most `max-w-prose`) beside a 224px side column,
which moves above as one wrapping row below an 880px page container.

## The list

`MergeBox` (every word from `mergeBoxOf`) is a short list named `What to do`. It has no
verdict of its own: the line under the title says that
([branch-page.md](branch-page.md#the-verdict)), and both read the same
`RequestVerdictFacts`. A merged or closed pull request has no list: see
[after the merge](branch-page.md#after-the-merge).

The rows stand in the order of the header's button (`branchStepsOf`), so the first row
with a verb is the next step. A row with nothing to press comes after them.

| Row       | Reads                                                                                | Opens    | Verbs                                    |
| --------- | ------------------------------------------------------------------------------------ | -------- | ---------------------------------------- |
| work      | `An agent fixes 2 comments` (`branchWorkSentenceOf`)                                 | Comments | `Stop`                                   |
| comments  | `omar-t asked for changes`, `2 fixes are ready`, `An agent asks you something`       | Comments | `Fix`, `Read them` and `Apply`, `Answer` |
| online    | `omar-t pushed 1 commit you don't have`                                              | Commits  | `Replace it`, `Add it under yours`       |
| push      | `2 commits are only on this Mac`                                                     | Commits  | `Push`                                   |
| conflicts | `main changed the same lines`, with the files                                        | Commits  | `Resolve`                                |
| checks    | `lint failed`, `2 checks failed`, `Checks run`                                       | Checks   | `Run again`, `Fix`                       |
| review    | `omar-t has to look again`, `dana-r was asked`, `Nobody has been asked to review it` | Comments | `Ask again`, `Ask for a review`          |

- A verb of a row is the header's own action (`byStep` from `branchActionsOf`, pressed
  through `press`), so its question, its busy word and its refusal are the same.
- The row is one button that opens its tab. Its verbs are buttons of their own, with the
  full name for a screen reader: `Fix lint`, `Run lint again`.
- `Run again` shows when every failed check belongs to one GitHub Actions run
  (`rerunnableCheckOf`). Else each check has its own on the Checks tab.
- Where the host can't ask the same person again, the row says `They see your push on
GitLab` and has no verb.
- While the host does not answer, only the verbs that work on this machine stay
  (`isLocalStep`).
- `Fix` starts at once with the last model of the session, and the row becomes the work
  row with `Stop`. `Choose the comments to fix…` in `⋯` opens the Fix comments drawer.
- Below a 560px list the verbs go under the text.

What passes is one plain line at the end: `6 checks passed · Approved by kenji-w · Fits
on main`. `Fits on main` shows only when it is known: main did not move, the prediction
is clean, or the host says it can merge and nothing waits to be pushed.

## The side column

`PullRequestProperties`, read from the branch on screen:

- **Reviewers**: people only, the asked ones first, each verdict after the name
  (`Asked`, `Changes`, `Approved`); `+` opens a picker over the host's
  collaborators. `Ask again` shows on the row of a reviewer who answered. A short skeleton shows until they are read, never `Nobody asked
yet` before.
- **Closes**: the issues it closes; `Linked issues` when it also mentions one
  (`Link issue` opens the popover).
- A bot is no reviewer: it speaks in the Activity, with one word from `botWordOf`. A
  bot is known by the host's author type (`isBotLogin`, [hosts.md](../hosts.md)); the
  `[bot]`, `-bot` or `_bot` suffix applies only when the host gives no type, so a user
  named `northwind-bot` stays a reviewer.

## The description

- Markdown with `Edit` beside its heading, folded after five lines behind `Show all`
  (`DescriptionFold`; focus on a link under the fold opens it).
- The body's headings read as bold lead-ins, and a first heading repeating
  `Description` is dropped (`demoteBodyHeadings`). A code fence closes only on the
  same character, at least as long and with nothing after, as CommonMark says, and
  an unclosed fence runs to the end, so a heading in code stays literal. The edit
  preview keeps headings as written.
- A click on the text opens the editor too: a textarea with Write and Preview, `Save`
  and `Cancel` at its end; a failure keeps the draft with Retry. An empty description
  reads `No description yet` with `Add description`.

## The Activity

Oldest first: who opened it; the pushes (one author's pushes in a row fold into one
row with the commit count, `foldPushes`); the reviews; one comments line, `4 open
threads on files, 2 need you` (or `All threads on files resolved`), opening Comments;
one checks line opening Checks; your edits of this session and the merge. While the
view loads, three `PullRequestActivitySkeleton` rows behind `SkeletonSwap` (nothing
for 120 ms, then at least 160 ms).

- **One count of threads.** The comments line's and the merge box's open and need-you
  counts are one number each, read once in `PullRequestPage` from
  `pullRequestThreadCountsOf`, and each review app's `issue` count reads the same
  entries ([branch-comments.md](branch-comments.md#one-function-per-number)). A
  thread left open on the host counts as open; a host thread outside the queue never
  adds one, nor does a local note.
- The merge box row reads `6 open threads · 1 needs you · 2 unread` under a review
  that asked for changes, each part after the first hidden at 0
  (`openThreadsLineOf`). The unread part comes from `unreadThreadsOf` over the
  selected source's threads not yet seen in Comments, hidden until the reads and your
  host name load.
- **Review apps** get one row with their `botWordOf` verdict (`1 issue`, `3
resolved`) and summaries folded behind `Show summary` (`groupBotActivity`); a
  bot's approval stays its own review row.
- It has no filter. On GitLab and Bitbucket with no detail loaded the comments line is
  built from the loaded host threads (`hostCommentsOf`); GitHub shows none until its
  detail loads.
- Faces and quiet nodes (`ActivityLeadMark`, `WorkNode look="quiet"`: failing checks
  on the solid danger node, threads that need you on the solid amber one, passing
  checks a bare check, the rest neutral) sit on a 1px `border-soft` spine; ages sit in
  the `ActivityMeta` column; rows that open something carry `ROW_INTERACTIVE`.

## Without a pull request

The section is the branch page (`BranchStartPage`): no merge box and no summary. Its
line (`branchStartLineOf`) reads `3 commits, only on this Mac`, `Up to date with origin`,
`2 commits only on origin` or `Rebasing`, and adds `Pre-push hook
passed` or `Pre-push hook declined` with its age once this machine pushed, a pass
only while nothing waits to be pushed.

The hook result comes from the push result, the repo's pre-push hook being the one
local gate, kept in memory per mount (`local-checks` slice, `mountLocalChecks`), so
after a restart the line says nothing until the next push. A push that went through
counts as passed, hook or not; a failure that does not name `pre-push` keeps the last
result, a remote `pre-receive hook declined` included (`localCheckOf`).

## The create form

Prefilled from the branch (`pullRequestPrefillOf`): one commit gives its headline;
several give the linked issue and the first headline, the description listing the
others (never a `fixup!`, `squash!` or `amend!` one, nor the headline's); `Closes
HL-1372` for a Linear issue. `Into` starts on the mount's base (`defaultBase`), the
host default filling it only when empty.

- **It works on the branch on screen**: that mount's status and base branches, never
  the session's write destination. On GitLab `CreateMrForm` takes the same mount and
  prefill and hands the mount to `createMrForSession`.
- **Its submit is the tab's one primary**, as `Push and create pull request` while
  commits are not on origin; while it leads, the header's `Open pull request` steps down
  (`isFormLeading`). When a text waits or a conflict is predicted the header leads and the
  submit is secondary. A base that moved changes nothing: `NewerBaseLine` says
  `main has 2 newer commits, and yours fit on them.` once the prediction is clean.
- When the copy online has other commits the submit keeps its words and follows
  [the push](branch-push.md#a-push-that-replaces-the-copy-online): it asks only when a
  commit would be lost or origin is not read, then pushes with lease and opens the request
  (`createPrForSession` with `forcePush`); a plain push is never tried there.
- While a rebase is stopped the form waits and lists the conflicting files; a branch
  with no commit of its own shows `No commits on this branch yet`.
- **Layout.** One input card (the title as a large borderless field, the
  description growing from 6 to 16 lines, `Write with Scribe` with its routing and a
  faint `Markdown` in the bottom row); the settings as properties in the side column
  (`Into`; the switch `Open as a draft` only where the host sets
  drafts; `Reviewers` only where it can request them, asked right after creation;
  `Closes` with the linked issues; the changelog entry under `More options` when
  Scribe wrote one); the actions inline at the end, right aligned: `Discard text`
  (with Undo) and `Create pull request`, or `Create draft pull request` with Draft.
- Scribe's job shows in the card: skeleton lines while it writes, a running dot with
  the seconds and `Stop`, a danger notice with `Retry` on failure. Creating shows
  `Pushed <branch>` and `Opening the pull request` in the same row; a failure keeps
  the text under a danger notice with `Details`. A `Follow` toast ("Pull request #318
  opened") shows only when the page is not on screen.

## Hosts

Every write goes through the host-neutral `PullRequestPort`
(`packages/core/src/review-source`), built per host in
`store/slices/review-source/pullRequestPortFor.ts`; the page reads the capability
table (`REVIEW_SOURCE_CAPABILITIES`), never the host. A control the host forbids on
an existing object is disabled with its reason (`Bitbucket has no draft pull
requests`, `Turned off in payments-api`, `Set by the project`); a concept the host
lacks is left out.

- **GitLab** uses the same page with its own calls and words (`merge request`, `MR
!42`, `Open on GitLab`). `gitlabPullRequestPort` goes through Tauri commands that
  hold the stored token. `Mark ready` and `Convert to draft` change the title's
  `Draft:` prefix, Merge lists the project's allowed ways, and a token without the
  `api` scope reads `This merge request needs more GitLab access` with `Open GitLab in
Connections`. A branch with no merge request gets the same form with `Create merge
request`, the same Scribe job and no reviewers.
- **Bitbucket** uses its own adapter (`bitbucketPullRequestPort`, built by
  `bitbucketPortOf` from the mount's request): merge offers three strategies, `Close`
  declines, and the draft and reopen controls are left out.
