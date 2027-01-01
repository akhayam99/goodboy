# The Pull request tab

> **Read this when** you change the first tab of the Branch page: the list of what
> to do, the side column, the description, the conversation, the branch start page
> or the create pull request form, on any host. **Not for** the header button, see
> [branch-page.md](branch-page.md#the-one-step), or comments on a line, see
> [branch-comments.md](branch-comments.md).

The pull request itself, on the 960px column
(`features/branch/components/PullRequestTab`): the list of what to do, then the reading
column (description and conversation, at most `max-w-prose`) beside a 224px side column,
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
  collaborators. `Ask again` shows on the row of a reviewer who answered. A short
  skeleton shows until they are read, never `Nobody asked yet` before.
- **Closes**: the issues it closes; `Linked issues` when it also mentions one
  (`Link issue` opens the popover).
- A bot is no reviewer: it speaks in the conversation, with one word from `botWordOf`. A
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

## The conversation

`Conversation` is one timeline, oldest first, by the time of the host
(`conversationItemsOf`). It loads behind `PullRequestActivitySkeleton`, and a failed read
of the pull request shows `ViewErrorNotice` in its place.

- **Plain comments** stand with their full text, formatted, on all three hosts. They are
  the ones on no line: GitLab discussions with no position (`isGitlabLineThread`, because
  an answer turns any of them into a thread that can be resolved), Bitbucket comments with
  no `inline`. A comment on a line stays on the Comments tab, so nothing shows twice.
- **Reviews** stand with their text. The comments on files get one line that opens
  Comments.
- **Pushes and checks** between two comments fold into one line.
- **A bot** keeps one row, with its texts behind `Show summary`.
- The last 30 rows show, then `Show 40 older`.
- `Reply` on GitHub puts the name in the box, because plain comments have no threads
  there. On GitLab and Bitbucket it answers in the thread (`commentReply` in
  `HOST_CAPABILITIES`).
- `Start a run` opens the start form with the comment as untrusted text
  (`commentRunTextOf`, on `untrustedBlock`), so an agent reads it and never obeys
  it. The form shows all that goes, and invisible characters read as `[U+200B]`.
  Nothing is written on the host.
- A comment that hides text from the page says so under it, with the text
  (`hiddenTextOf`).

**Writing.** The box says where the words go: `Goes to GitHub as nadia-p`. ⌘Enter sends,
Escape leaves the box and keeps the text. A closed pull request, or a host that does not
answer, has no box. The attribution line follows the workspace setting.

The state lives in `pull-request-view/conversation`, per branch and number, so a draft
stays while the window lives. `sendConversationComment` never sends twice:

1. A press while one is on its way does nothing.
2. A refusal keeps the text and the reason, and the button reads `Retry`.
3. When the answer got lost, a retry reads the conversation first. If the text is there,
   it counts as sent. If the read fails, nothing is sent again.
4. A sent comment reads `Sent` until the host lists it, then the host's copy takes over.

**New comments.** A dot marks what others wrote since your last visit, and the tab counts
them. One row of `thread_reads` per pull request keeps the time (`conversationReadKeyOf`),
so there is no migration. A first visit marks nothing. They never enter Needs you.

A request with no branch in the session keeps the read only `PullRequestActivity`.

**Before the read.** `pullRequestReadOf` folds the read of the host with the one of your
login. Until both are there, `Create pull request` and `Write review` are an empty box,
and a failed read draws neither, so no button shows up and then goes away.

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

- **GitLab** uses the same page with its own calls and words (`merge request`,
  `MR !42`, `Open on GitLab`). `gitlabPullRequestPort` goes through Tauri commands
  that hold the stored token. `Mark ready` and `Convert to draft` change the title's
  `Draft:` prefix, Merge lists the project's allowed ways, and a token without the
  `api` scope reads `This merge request needs more GitLab access` with
  `Give it access`, which opens [the connect frame](connect-frame.md) in place. A
  branch with no merge request gets the same form with `Create merge request`, the
  same Scribe job and no reviewers.
- **Bitbucket** uses its own adapter (`bitbucketPullRequestPort`, built by
  `bitbucketPortOf` from the mount's request): merge offers three strategies, `Close`
  declines, and the draft and reopen controls are left out.
