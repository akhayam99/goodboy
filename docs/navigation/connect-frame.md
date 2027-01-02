# The connect frame

> **Read this when** you connect a tool or an agent anywhere in the app, renew a key, or add a right, a page or a token shape. **Not for** the list of accounts and the key checks ([connections.md](connections.md)) or how an agent's sign in runs ([../providers/sign-in-checks.md](../providers/sign-in-checks.md)).

Every connection is the same three steps, in one panel inside the page and never
a dialog: get it, bring it back, the proof. The code is `features/connect/`.

## The parts

- **`ConnectFrame`** draws a head and three `ConnectStep`s and holds no logic. A
  step has a status (`later`, `current`, `working`, `done`, `broken`), a title, a
  help line, a quiet control at its end and a body. Any subject can use it: a tool
  with a token, a sign in page, an agent.
- **`TokenConnect`** is the frame for a tool with a token. `useTokenConnect` is
  its machine, `getStepOf`, `bringStepOf` and `proofStepOf` turn a phase into a
  step, and every word of a failure lives there.
- **`ConnectTool`** picks the connector of a tool (`tools/`). A door mounts this
  one, with the workspace, the tool, what it needs (`read` or `write`), `onDone`
  and `onClose`.
- **`ConnectProofView`** shows the person, what Goodboy can and can't do, up to
  three open items and the day the token ends.

## Rules

1. What this Mac already knows comes first, in one button: an account saved in the
   keychain, a tool that is signed in, a sign in page. A pasted key is the second
   way, one quiet line.
2. One step is open, the others are one line. The frame has one filled button.
3. Nothing is saved before the proof. A token that misses a right is saved only
   after **Keep it for reading**. A token of somebody else is saved only after the
   person picks it, and it gets its own place in the keychain.
4. A failed keychain write changes nothing, keeps the token in the field and
   offers **Try again** without asking the host again (`saveToolConnection`).
5. The clipboard is read only when the person presses **Paste**, never by itself. A
   paste is checked at once, typing after half a second. A paste anywhere in the
   frame goes to the token, except in another field. A late answer is dropped.
6. A change of the address drops the answer of the old one before it is used.
7. Escape closes the frame and gives the focus back to the button that opened it.
   When another window connects the same tool, an untouched frame closes itself.
8. The pages of the hosts open in the person's own browser, where they are signed
   in.
9. The proof stays for a second and a half, then `onDone` runs.

## Where a key goes

| Step               | Where the key is                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| Pasted             | In the memory of the frame. A password field shows it as dots                                             |
| Its shape is known | `tokenShapeOf` compares the start with `TOKEN_SHAPES`. A key of another host stops here and is never sent |
| Checked            | It goes to its own host, through the Rust command of that host, over https                                |
| Saved              | In the keychain, through Rust. The database gets the account, the rights and the end date                 |
| After              | The field is empty. Closing the frame drops it too                                                        |

The frame shows its own sentence for each kind of failure (`connectFailureOf`) and
never the text of the host, since a host can repeat what it was sent. The key is
never in the store, a log, an error, an address or a picture.

## Rights and pages

`CONNECT_SOURCES` holds, per tool, the page, the rights to read, the rights to
write and the official page that proves each. `connectSources.test.ts` fails on a
row without one. What no official page says stays out.

A first connection asks to read. The rights to write come when a door needs them
(`need: 'write'`), or when the person asks for both at once.

What each host says about a key:

| Tool      | Rights                                                                                                                 | End | Read by                                             |
| --------- | ---------------------------------------------------------------------------------------------------------------------- | --- | --------------------------------------------------- |
| GitHub    | `X-OAuth-Scopes` header ([page](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps)) | no  | `gh_account_proof`, `gh_status`                     |
| GitLab    | [`GET /personal_access_tokens/self`](https://docs.gitlab.com/api/personal_access_tokens/)                              | yes | `gitlab_token_proof`                                |
| Slack     | `x-oauth-scopes` header ([page](https://docs.slack.dev/authentication/installing-with-oauth))                          | no  | `slack_token_proof`                                 |
| Bitbucket | the repositories answer or a 403                                                                                       | no  | `bitbucket_token_proof`                             |
| Sentry    | the organizations and projects answer                                                                                  | no  | `sentry_list_organizations`, `sentry_list_projects` |
| Jira      | none to choose: the token does what the person can do                                                                  | no  | `jira_validate_connection`, `jira_list_projects`    |
| Linear    | no way found                                                                                                           | no  | `linear_key_proof`                                  |

What a host doesn't say, the proof says as unknown, never as allowed.

Bitbucket takes the token alone, as a
[Bearer header](https://support.atlassian.com/bitbucket-cloud/docs/using-api-tokens/),
so the frame asks for the workspace only. An account saved with an email keeps
signing with it (`Credentials::sign`). Slack opens a page that creates the app with
the rights already in it (`buildSlackManifestUrl`).

Jira and Sentry ask for a project after the check, and only when there is more than
one and none is kept from before.

## GitHub signs in by itself

GitHub needs no token. `GithubConnect` looks at this Mac first (`useGithubSignIn`):

1. `gh` is missing: it installs with Homebrew when that is there, else its page
   opens (`gh_install_way`, `gh_install`). The frame looks again when the window
   comes back.
2. `gh` is signed in: nothing is asked, the proof shows at once.
3. Nobody is signed in: Goodboy runs `gh auth login --web` with no terminal, so
   `gh` asks nothing about git and writes nothing in the git settings. It reads the
   code `gh` prints. **Copy and open GitHub** copies it and opens
   github.com/login/device.

One sign in runs at a time in the app. A second window joins it with the same code,
and it stops when the last frame that holds it closes (`SignInDesk` in
`github/sign_in.rs`). The code lives
[15 minutes](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps).
The page gets the kind of the end (`SignInOutcome`), never the words of `gh`. The
sign in stays with `gh`: Goodboy never sees that token.

A missing right (`right="workflow"` or `right="repo"`) runs
`gh auth refresh --scopes <right>`. Rust refuses any other right. **Use a token** is the quiet way, and the only one for a
second account in one workspace.

`gh_account_proof` reads who it is and the rights from the `X-OAuth-Scopes` header,
then the repository and the open issues. When a door names a repository the account
can't see, the frame says so and doesn't go on.

A clone of a private repository opens this frame under its line
(`GithubDoorContext`, filled in `App.tsx`) and goes on by itself. GitLab and
Bitbucket clones still name the command to run.

## The doors

`ToolDoor` opens the frame of any tool, GitHub included, where something is missing.
What only reads goes on by itself after. What leaves this Mac never does: the
button comes back and the person presses it.

| Door                                                | Where                                                                                                                 | After                                                       |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| An agent reads a tool that isn't connected          | above the message box, in every chat of the session (`ToolNeedDock`), under the open card when something already asks | the read goes on, see [query-bridge.md](../query-bridge.md) |
| The first task of setup or of an empty Board        | `FirstTask`, alone on the step while it connects                                                                      | the issues show in the list                                 |
| An empty Tasks page                                 | `TaskToolRows`, under the row of the tool                                                                             | the tasks load                                              |
| A pasted issue or a search finds no tool            | `LookupStatusRow`, in Tasks and Search                                                                                | the lookup runs again                                       |
| A tool refuses its key in Tasks                     | `TaskFailureLine`                                                                                                     | the tasks load again                                        |
| A record of a tool that was disconnected            | `FocusedTaskBody`                                                                                                     | the record loads                                            |
| Checks or a merge request that the token can't read | `AccessNotice`                                                                                                        | it reads again                                              |
| A push that GitHub refuses for `workflow`           | `PushRightNotice`, `missingPushRightOf`                                                                               | the person pushes again                                     |
| A Slack draft without a right that Slack names      | `SlackDraftAnswerRow`, in a chat and on the page of the thread                                                        | the person sends again                                      |

A key leaves this Mac only after a press: a paste, **Check with** the address, Enter, or
**Use** on a saved account. Typing, leaving a field, or coming back to the window sends
nothing. A paste waits for the button when the address was edited and not confirmed
(`useHostField`). An edit cancels the check that runs and any wait. The one thing that
goes again by itself is a check the host asked to delay, with the same key and address.

Mail uses the frame with steps of its own (`MailConnectGuide`), and there a whole app
password is tried without a press, once ([mail.md](../features/mail.md)).

A saved account brings its own address: the site, the email or the server of the binding
that uses it (`savedBindingOf`). When nothing uses it, the frame asks. Rust checks the
address too, see [hosts.md](../hosts.md).

A key of another service is refused before any request (`tokenShapes.ts`), and so is text
with spaces or line breaks (`keyRefusalOf`), which isn't kept.

A save names the account it replaces (`expectedId`). When the workspace points to
another account by then, nothing is written and the frame says so
(`AccountChangedError`).

When the answer to an agent doesn't arrive, the card stays with **Retry**. It sends the
answer again, never the key.

Several agents of a chat that miss the same tool share one card (`toolNeeds` in
the store, `addToolNeed`). **Go on without it** answers them all and asks no more in
that session. A window that didn't connect the tool drops the card too.

## Scenes

`?scene=connect-gitlab-open`, `-paste`, `-wrong`, `-refused`, `-offline`, `-weak`,
`-ended`, `-other` and `-done`. `?scene=connect-github-install`, `-code`, `-waiting`,
`-right`, `-unseen` and `-done`. `?scene=connect-linear-open`, `connect-linear-done`,
`connect-bitbucket-open`, `connect-jira-choose`, `connect-sentry-open`,
`connect-slack-weak` and `connect-slack-no-reactions`. `?scene=connect-chat-need` is the card in a chat. `?scene=accounts-list`,
`accounts-repair`, `accounts-first` and `accounts-no-workspace` are the list.
