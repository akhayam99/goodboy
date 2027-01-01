# What differs per host

> **Read this when** you change or doubt a fact that differs per host, such as a
> merge method, a link shape or who can resolve a thread, and need the vendor
> page it comes from. **Not for** how requests are refreshed, see
> [freshness.md](freshness.md).

The values live in `HOST_CAPABILITIES`
(`packages/core/src/review-source/hostCapabilities.ts`). This page says what
each field means and where each host documents it.

## What a row holds

- **`label`, `nouns`:** How the app names the host and its request: "pull
  request" or "merge request", `#` or `!`
- **`mergeMethods`:** Every merge method the host can ever offer, in default
  order
- **`fallbackMergeMethods`:** What the app offers when it cannot read the host's
  own merge settings
- **`requestSegment`:** The path piece of a request url that comes before its
  number
- **`commitSegment`:** The path piece that comes before a commit sha in a commit
  link
- **`identity`:** Where "who am I" comes from: the `gh` login, an access token,
  or an email with a token. The `gh` login runs only when no key is stored; a
  key that cannot be read stops the call with an error. A GitHub image in
  rendered Markdown needs a stored key; the `gh` login is not borrowed to load
  it, and the app says so
- **`canReconcileByBranch`:** The host can find the request opened from a source
  branch, so a lost link can be rebuilt
- **`draft`:** `native`, `title-prefix` (the host marks a draft in the title) or
  `none`
- **`canResolveThreads`:** A review thread can be marked resolved
- **`canReopen`:** A closed request can be reopened
- **`canPinMergeToHead`:** A merge can be tied to the commit the user reviewed,
  so a branch that moved is refused instead of merged
- **`bridgeProvider`:** The provider name in the query bridge catalog
- **`bridgeVerbs`:** The bridge verbs for merge, find by branch, reply, resolve,
  ready and create, `null` if absent

`REVIEW_SOURCE_CAPABILITIES` (the flags the UI reads) is declared next to it in
`types.ts`. A test keeps the two in step, so a flag cannot say a host can
resolve a thread while its row says it cannot.

## Where each field comes from

When a vendor changes one of these pages, change the row and this list in the
same commit.

### Merge methods

- **GitHub:**
  [Merge a pull request](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request):
  `merge_method` is `merge`, `squash` or `rebase`
- **GitLab:**
  [Merge a merge request](https://docs.gitlab.com/api/merge_requests/#merge-a-merge-request)
  takes `squash`; the project's `merge_method` and `squash_option` come from
  [Projects](https://docs.gitlab.com/api/projects/)
- **Bitbucket:**
  [Pull requests, merge](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/):
  `merge_strategy` is `merge_commit`, `squash` or `rebase_merge`

### Which methods the repo allows

- **GitHub:**
  [Repository](https://docs.github.com/en/graphql/reference/objects#repository):
  `squashMergeAllowed`, `mergeCommitAllowed`, `rebaseMergeAllowed`
- **GitLab:** [Projects](https://docs.gitlab.com/api/projects/): `merge_method`
  (`merge`, `rebase_merge`, `ff`) and `squash_option`
- **Bitbucket:** Not read: all three are offered

### Request url shape

- **GitHub:** `html_url` in
  [Get a pull request](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request):
  `/pull/<n>`
- **GitLab:** `web_url` in
  [Merge requests](https://docs.gitlab.com/api/merge_requests/):
  `/-/merge_requests/<iid>`
- **Bitbucket:** `links.html` in
  [Pull requests](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/):
  `/pull-requests/<id>`

### Commit link shape

- **GitHub:** `html_url` in
  [Get a commit](https://docs.github.com/en/rest/commits/commits#get-a-commit):
  `/commit/<sha>`
- **GitLab:** `web_url` in [Commits](https://docs.gitlab.com/api/commits/):
  `/-/commit/<sha>`
- **Bitbucket:** `links.html` in
  [Commits](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-commits/):
  `/commits/<sha>`

### Identity

- **GitHub:**
  [Get the authenticated user](https://docs.github.com/en/rest/users/users#get-the-authenticated-user),
  read through `gh api user`
- **GitLab:** [Users](https://docs.gitlab.com/api/users/), `GET /user` with the
  access token
- **Bitbucket:**
  [Users](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-users/),
  `GET /2.0/user` with the account email and token

### Find the request by branch

- **GitHub:**
  [List pull requests](https://docs.github.com/en/rest/pulls/pulls#list-pull-requests),
  `head` filter
- **GitLab:**
  [List merge requests](https://docs.gitlab.com/api/merge_requests/),
  `source_branch` filter
- **Bitbucket:**
  [Pull requests](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/),
  query on `source.branch.name`

### Draft

- **GitHub:**
  [Mutations](https://docs.github.com/en/graphql/reference/mutations): the mark
  ready for review and convert to draft mutations, run through `gh pr ready`
- **GitLab:**
  [Draft merge requests](https://docs.gitlab.com/user/project/merge_requests/drafts/):
  the title starts with `Draft:`
- **Bitbucket:** No draft call is used

### Resolve a thread

- **GitHub:**
  [Mutations](https://docs.github.com/en/graphql/reference/mutations):
  `resolveReviewThread`
- **GitLab:** [Discussions](https://docs.gitlab.com/api/discussions/): resolve a
  merge request thread
- **Bitbucket:** No resolve call is used: a comment is a comment

### Pin a merge to the reviewed head

- **GitHub:**
  [Merge a pull request](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request):
  `sha`, run through `gh pr merge --match-head-commit`; a moved head answers
  "Head branch was modified"
- **GitLab:**
  [Merge a merge request](https://docs.gitlab.com/api/merge_requests/#merge-a-merge-request):
  `sha` must match the source branch head, a mismatch answers 409
- **Bitbucket:**
  [Pull requests](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/):
  no pin parameter, so `source.commit.hash` is read just before the merge and
  compared

### Change the target

- **GitHub:**
  [Update a pull request](https://docs.github.com/en/rest/pulls/pulls#update-a-pull-request):
  `base` (`canChangeTarget`). The branches on offer are the `refs` of the
  request's
  [Repository](https://docs.github.com/en/graphql/reference/objects#repository)
- **GitLab:**
  [Update a merge request](https://docs.gitlab.com/api/merge_requests/):
  `target_branch`, ignored once merged, so the branch in the answer is compared.
  The branches on offer come from
  [Branches](https://docs.gitlab.com/api/branches/)
- **Bitbucket:** Off: no documented way was found

### Plain comments

- **GitHub:**
  [Issue comments](https://docs.github.com/en/rest/issues/comments#create-an-issue-comment):
  a pull request is an issue, so its plain comments have no threads
  (`canComment`, `commentReply: 'mention'`)
- **GitLab:** [Notes](https://docs.gitlab.com/api/notes/) and
  [Discussions](https://docs.gitlab.com/api/discussions/): a discussion with no
  position is a plain comment, and an answer goes to its discussion
- **Bitbucket:**
  [Pull requests](https://developer.atlassian.com/cloud/bitbucket/rest/api-group-pullrequests/):
  a comment with no `inline`; an answer names its `parent`

### Ask a reviewer again

- **GitHub:** [`gh pr edit`](https://cli.github.com/manual/gh_pr_edit):
  `--add-reviewer` adds or re-requests a reviewer (`canAskAgain`)
- **GitLab:** Off: the
  [merge requests API](https://docs.gitlab.com/api/merge_requests/) sets
  `reviewer_ids` and names no way to ask a person already in the list
- **Bitbucket:** Off: no documented way was found

### Bot author

- **GitHub:** [Bot](https://docs.github.com/en/graphql/reference/objects#bot):
  the reviews query asks `author{__typename login}` (`fetchReviewBotLogins`),
  and `gh pr view --json reviewRequests` carries `__typename`; a review app's
  login comes without `[bot]` there
- **GitLab:** Not read: the login suffix `[bot]`, `-bot` or `_bot`
  (`isBotLogin`)
- **Bitbucket:** Not read: the login suffix (`isBotLogin`)

### Reopen

- **GitHub:**
  [Update a pull request](https://docs.github.com/en/rest/pulls/pulls#update-a-pull-request):
  `state` back to `open`
- **GitLab:**
  [Edit a merge request](https://docs.gitlab.com/api/merge_requests/):
  `state_event` is `reopen`
- **Bitbucket:** The pull request group has decline and merge, no reopen
