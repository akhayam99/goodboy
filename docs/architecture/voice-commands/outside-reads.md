# Reads of outside and private text

> **Read this when** you change what Fido reads from a tracker, a log, a
> terminal, a page, a mail, a meeting or Slack, or add a private read with its
> consent. **Not for** the other tools, see [tools.md](tools.md), or how outside
> text is framed in any prompt, see [untrusted-text.md](../untrusted-text.md).

The untrusted readers live in `features/voice/tools/look/untrusted/`. Each
returns `{ text, source, isTruncated, concluded }`. `text` is cleaned of ANSI
codes and control characters, cut to its cap and goes to the model only inside
`untrustedBlock`, because the loop fences every result of an untrusted tool.
`concluded` is one line the app writes itself, with counts and file names and
never a quoted line, and it is what the thread shows. A source that is missing
reads as `text` holding the reason and `concluded` starting with
`Not available`, never as a throw. The caps are in `UNTRUSTED_CAPS`. The prompt
keeps the first `VOICE_LOOP_LIMITS.resultChars` of a read, so `tailReadOf` cuts
a log or a chat from its start until the end fits.

## Tasks and errors of a tracker

- `look.tasks` searches the tasks, issues and errors of every connected tracker.
  No tracker has a path of its own above
  `features/voice/tasks/hosts/askHost.ts`. `warmLooks` runs `loadTaskFind`, and
  the reader prints what `taskFinds` holds.
  - The words become stems: noise words go, a plural or a final vowel goes, and
    a name in camel case, a file name and a route split into the same parts
    (`taskPhraseOf`). A record fits when every stem of `query` or of `gloss`,
    its English form, starts one of its words. A title match comes before one in
    the text, then the newest.
  - The records come from `trackerSources` first. A host is asked only when
    nothing held fits, when that tracker was never read, or when the state asked
    for is not `open`, which is all the feed keeps. Each host has six seconds
    and they run side by side, so a slow one costs only its own rows. The
    repositories of one host stop half a second earlier (`timeUp`), so one that
    never answers doesn't cost the rows of the others.
  - The commands are read only and use the hosts the trackers already have:
    `linear_search_issues`, `jira_search_issues`, `gitlab_search_issues`,
    `sentry_fetch_issues` (the message, then the file, then the route),
    `bitbucket_list_pull_requests` and `searchIssues` for GitHub, one repository
    at a time. GitHub and GitLab search issues only, and the line of `searched`
    says so.
  - A word that looks like a code (`NW-42`, `#57`) is looked up first, for three
    seconds. A project the person names narrows it, a state does not: a number
    names one task, done or not. When no task has it, the words are searched as
    usual, so `utf-8` is no dead end.
  - Linear and Jira tasks name no Goodboy project. When a project is asked and
    none of their rows holds it, the rows stay and `searched` says the project
    was not applied.
  - `searched` names each tracker with how many records were read, and
    `notSearched` each one that failed and why, one repository of a host
    included. `nearest` holds up to three records that fit in part. So a partial
    read never sounds like "none".
  - With no words it lists the open ones assigned to the person, and `alsoOpen`
    counts the errors and pull requests that have no assignee to match.
  - Slack is no tracker. A question that names it gets `SLACK_IS_IN_TEAM`, which
    points at the Team page.
- `look.task` opens one by its handle: state, person, age, the first 900
  characters of the text and the last three comments. For an error it gives the
  count, the people, the place and the top of the stack, the frames of the app
  first (`taskStackOf`). A host that fails leaves what is held and says what was
  not read.
- `maskReadKeys` covers keys and tokens in the words of a task before they are
  cut (`taskTextOf`). `maskKeys` covers the title a topic or a step keeps.
- A record found this way has no row in `inboxRecordIndex`. `knownRecordOf`
  reads both, and `newestRecordOf` picks the later version of one key, so
  `record.open`, `record.launch` and the Tasks page find it. Two workspaces can
  hold one key, so `indexedRecordOf` looks in the current one first. A focus on
  such a record that the model calls `task.open` moves to `record.open`
  (`retargetIssueStep`).

## Logs, terminals, chats, pages and changes

- `look.checkLog` takes a pull request handle and a check name. It reads the
  lines the PR page already keeps in `checkLogs`, at most 60. When the log was
  never loaded it calls `readCheckLog`, the loader the PR page uses, and says to
  look again.
- `look.terminal` takes an optional terminal tab handle, else the tab in front.
  It reads the scrollback the terminal registers in `terminalText`, or the Rust
  scrollback when the tab is not drawn, last 60 lines. It adds `shell`, the
  state from `terminalWaitOf`, and `question`.
- `look.transcript` takes the handle of an agent or a Lead and reads the last 40
  lines of its chat from `state.transcripts`, through `transcriptTurnsOf`. A
  chat that is not in memory is loaded first and stays unread.
- `look.page` reads the text of the page in the browser panel of the session in
  front, at most 4,000 characters, through `browserHost.pageText`, the call that
  also sends a page to an agent.
- `look.diff` takes an optional session handle and an optional file. It gives
  the changed files with counts, or the hunks of one file, at most 6,000
  characters, through `worktreeChangedFiles` and `worktreeDiffFile`.

## Mail, meetings and Slack

- `look.mails` takes an optional query. It lists at most 10 mails of
  `mailLooks`, the rows **For you** or the ones that match, never a closed mail
  or an imitator.
- `look.mail` takes the handle of a mail. `warmNamedLook` calls `loadMailLook`,
  which reads the whole mail and judges it again before any text goes out. Its
  code and its locks load together on the first mail read (`mailLookActions`).
- `look.meetings` takes an optional query and range. It lists at most 8 meetings
  with a report or a transcript, from `searchMeetings` over `meeting_search`.
  The first question fills that table from older meetings, for 5 seconds at
  most. Until it is done the result starts with `isStillReading`.
  `meetingTokensOf` drops the small words of a question and keeps short names. A
  Chinese, Japanese or Korean word is looked for anywhere in the text of the 200
  newest meetings of the range (`meetingHitsSql`), because the index splits on
  spaces. A query with no word in it says so and lists nothing. `meetingLineOf`
  covers codes and keys in the whole report first, then cuts the one line.
- `look.report` takes the handle of a meeting and a part: `summary`,
  `decisions`, `actions`, `questions` or `all`. With no report it says so, and
  `answerItemsOf` puts **Create report** under the answer, in the chat only: the
  floating card leaves too soon for it.
- `look.said` takes a meeting, a query and `why`. It gives passages with speaker
  and time, 3 for the whole phrase however many times it runs (`passagesLeft` of
  `phraseReadsOf`). With `why` `notInReport` it refuses until `look.report` ran
  in the same phrase; `whoSaid` skips that. An empty search says it did not find
  it, never that nobody said it.
- While a call is recorded (`LIVE_CAPTURE_STATES`) the three reads say so, and
  nothing offers a report.
- `look.threads` takes an optional query, a channel, `show` (`waiting` or
  `named`) and a range. `named` gives one line per message that names the person
  or a group of theirs, with who, the channel, when and the words: the newest of
  each thread first, then the others. A query that is only their own name counts
  as `named` (`isOwnNameAsked`), and a query that no mention holds gives them
  all with `notMatched`. Only the last `named` look fills the rows under the
  answer. A channel or a thread that failed is counted in `notRead`, and with
  nothing found and nothing read the look is not available (`missedReadOf`). It
  lists at most 10 threads of what the Team page holds, from the public channels
  the person follows (`openChannelsOf`). `slack_public_channels` asks Slack
  about the channels of those threads first, and one that turned private or got
  no answer is left out. An empty search says it did not find it, never that
  nobody said it.
- `look.thread` takes the handle of a thread. `slack_public_thread` checks the
  channel and reads the replies right after, in one call, and reads nothing when
  the channel is not public. It gives the first message and the newest that fit
  1,700 characters.
- Both drop an answer for another person or another Slack (`isSamePerson`). A
  thread on screen that they may not read gives one line that says to ask in the
  thread itself, with no name in it.

The Slack readers are in `apps/desktop/src/features/team/look/`. They print only
what `slack_public_channels` or `slack_public_thread` found public a moment
before, and `withPublicNames` names a linked channel only from that answer.

## Private reads and the yes they need

Mail, meetings and Slack threads are private reads. `PRIVATE_READS` in
`features/voice/privateReads/` names the tools, the words and, for a read that
is off until the person turns it on, its `consent`: the setting, the title and
the question. A new private read is one entry there, its id in
`PRIVATE_READ_IDS` and one line per tool in `PRIVATE_LOOKS`. Everything below
reads those tables.

Before a round reads, `readGateOf` takes the setting from the database. Off, or
with a provider in the order nobody was asked about, it ends the phrase with a
`consent` item and reads nothing. When every provider in the order was refused
(`refused` of `consentAskOf`), the phrase ends with the line of `noReaderLineOf`
and asks nothing; Accounts keeps one **Allow** per refused provider. The setting
holds the allowed and the refused providers. The yes is a press, never a word:
`changePrivateRead` saves it with `swapSetting`, which writes only over the
value it read, so a yes never lands on a no of another window. Then
`answerAfterConsent` says the phrase again in the same turn. A phrase that
already did a step is not said again, so the step can't run twice:
`consent.again` asks the person to ask again. The `consent` item keeps
`isOpenMic`, so a phrase of the open microphone comes back as one and still asks
before it starts work. In another workspace nothing is said again.

A private read changes four more things, all from `privateReadOf`:

- `voiceModelComplete` gives the rest of the phrase only to a provider with
  `canRunWithoutTools` that `mayReadOf` finds allowed, and throws the line of
  `noReaderLineOf` when there is none. It reads the setting again before each
  call.
- `keptEntryOf` (the database row) and `keptTurnOf` (the thread, so the next
  prompts and the fold) take out the answer and every step that was not done.
  The card keeps them in memory. With a read that has a `consent` they also turn
  a done or undone step, the outcome and the end line into the name of the
  command (`commandNameOf`) and drop the rows, and the open confirm of
  `voiceTurnInputOf` is that name too. The inverse of a step stays in the row,
  for Undo.
- `plainAnswerOf` makes the answer plain, with no link label and no image.
- `mail.draftReply` and `team.draftReply` run without a yes only when `isSaid`
  finds the goal in the words of the person. The confirm shows a goal that is
  not theirs. After a read of text from outside in the same phrase,
  `team.draftReply` asks whatever the words are (`isHeldAfterOutsideText`): a
  thread can hold the very words that the person said. `list.ask` does the same
  with the question. It is done when the question is asked, and its answer never
  comes back to Fido.

`notePlanTurn` and `noteAskedTurn` save the mark of outside text with the turn,
so a plan that stops halfway still counts in `isMemoryTainted`. A question about
a step of `mail.*` or `team.*` is kept as a read of the mail or of the Slack
threads, also with the switch off, so its options never go into the next
prompts.

## A read that needs a moment

`runLookTool` answers at once, so a source that needs a Tauri call is read in
two looks. The first starts the read and answers `Not available`, with the
reason that it is loading. The result lands in `untrustedCache`, keyed by
target, valid 15 seconds, and a late answer for an old request is dropped
(`begin` and `finish` with a token). The second look reads it. The model has
rounds enough to look again.
