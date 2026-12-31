# The command layer

> **Read this when** you add a command a plan can call, change how a plan runs,
> or add an action, a place or a shortcut that the command map must cover.
> **Not for** how a store action is written
> ([typescript/state-writes.md](../typescript/state-writes.md)). The other pages
> are listed in [architecture.md](../architecture.md).

A command is a typed, named thing the app can do without a click. It sits above
the action registry and never replaces it. The voice never clicks the DOM: it
runs commands, and only commands.

## One command, four fields that matter

- **Arguments** are typed by kind (`session`, `project`, `pullRequest`, `agent`,
  `place`, `text`, `number`, `money`, `choice` and the rest). An object argument
  arrives as `{ spoken }` or `{ from: "stepN" }` (steps count from one) and
  reaches `run` as ids, through the `ResolveArgs` port. A command never reads a
  name.
- **Risk** is derived by `riskOf`, the strictest of four: what the command
  declares, the floor of its effect (delete, host, send, permission and spend
  are always `confirm`), the floor of a wrapped registry action (a `confirm` or
  a `danger` group is `confirm` unless the action has Undo), and the floor of
  its id: a push, force, merge, delete, remove, send, message, answer, allow
  or raise verb, `createPullRequest`, or the closing of a pull request or a
  mount, is `confirm` whatever the command declares and whether or not it has
  Undo. Closing a panel, a pane or an agent is not.
- **Undo** is `toast` (the wrapped action already registered one on the undo
  stack), `{ inverse }` (the outcome carries the arguments of the inverse
  command) or `none`.
- **Outcome** says what was touched or created, so a later step can say "that
  one", or says why it failed in plain words.

A command that depends on the state it finds can also ask at run time
(`confirmNow`): archive asks only when agents are running. A `setting.set` of
`afterMerge` or `resolveOnGithub` always asks, and its undo does not
(`canUndoUnasked`).

A command can skip the question it would ask: `canRunWhenSaid`, on
`session.start`, `session.startRun` and `home.answer` only. `saidStepOf` confirms the step by
the phrase itself when the phrase was held or typed (`isOpenMic` is false) and
`isSaid` finds the goal in the words of the person. A goal with words nobody
said, an open microphone or a plan with no phrase asks as before. Never set it
on a command that merges, pushes, deletes or allows.

`home.answer` is the only command that sends and may skip the question. All of
these must hold:

- The talk key was held. `isHeldKeyOnly` makes `saidStepOf` ask for
  `isHeldKey`, which `startPlan` sets for a held phrase only. A typed phrase, an
  open microphone and a step the model chose all ask.
- The words are one answer of the card, all of it, or its place
  (`replyOptionOf`). Part of one answer asks for a yes, and part of two asks
  which one.
- The card was in view for `DECISION_KEYS_AFTER_MS` before the words began
  (`inViewSinceMs` and the `startedAtMs` of the phrase).
- The answer goes to `holdAnswer`, so Undo works for five seconds.

`homeRouteOf` matches the words on this Mac before any model reads them.
`lead.answer`, `lead.allow` and `plan.approve` ask as before.

A command can hand its step to another command once the arguments are resolved
(`movesTo`, applied by `settledCommandOf` before `pre`). `record.launch` on an
issue that has a session becomes `record.openSession`, which opens at once.

Every command carries `phrases`, at least one Italian and one English way to
say it, and may add Spanish, French and German. A test requires them and fails
when two commands share one. The fast lane (`features/commands/fastLane/`)
matches the phrases of a command that needs no name, and the `{slot}` phrases
in its `patterns/` folder for the rest; the resolver does not read them. A
phrase that names an example object stays out of the fast lane, so "delete the
parquet session" never deletes the session on the screen. An argument marked
`isOptional` may be absent (the reason of a denial). A wrapped action that
offers choices (a settings page, a model) takes the spoken choice and fails in
plain words when the screen does not offer it.

A command that writes what the user saw declares `seen`: the card computes it
when it is shown (the plan version, the question, the send count, the limit,
the agent state) and the step keeps it until the yes. The run compares it with
the store and refuses in plain words when it changed. A run with no seen value
refuses instead of reading the store again. Every confirm has a second guard with
no declaration: the step keeps the text of the question (`askedText`), and
`gateStep` refuses when the text it would show at the yes is another one. A
question asked in one workspace is hidden in another (`askedIn`, `planHereOf`).
An undo is a new decision: both
undo paths (`registerUndo`, `undoHistoryEntry`) read the inverse's `seen` at
the moment of the undo and run it under a key of its own (`runInverse`). A command that needs data the
store loads lazily declares `prepare`, which runs before the arguments
resolve.

## Four ways to wrap

- an action of the registry with a target made of ids only
  (`commandFromAction`);
- a destination (`commandFromDestination`);
- an existing executor or store write (`commandFromStoreWrite`);
- a new action with no functions in its target, written once and used by the
  button too (not started).

The Lead and agent commands reuse the handlers the phone companion already
trusts (`decideShim`) and pass them the seen value of the step, never the
version found at run time, with the plan and step as the action key. A Lead
argument resolves to the Lead of the named session: the live one first, a
clarify when two are live, never the first tree in the list.

## How a plan runs

`startPlan` makes the plan id, stores the plan, reads the screen once, and `runVoicePlan` walks the
steps one by one. For each step it resolves the arguments once and keeps the
ids on the step, checks `pre`, pauses on `needs` for a clarify or a confirm,
then runs through `commitAfterConfirm`. A confirm command cannot run without an
explicit `confirmStep`: the executor throws if it is asked to. Steps of the
same command that need a yes are asked once: the pending confirm lists them in
`covers`, and the yes leaves a `grant` on each. A step whose text, ids or `seen`
facts differ from its grant when its turn comes asks again. The first failure
stops the plan and the later steps are skipped. `retryStep` reruns the failed
step on its stored ids, then puts back the steps the failure skipped and
continues with them. A retry of a confirm step asks again, and a confirm step in
the tail asks too. Steps that `cancelPlan` skipped stay skipped. A new plan
or `cancelPlan` invalidates the claim of the old one: steps that have not
started are skipped, a step that is running finishes and reports into the
history. Every action names its plan id and step index, and an answer for an
old plan id is dropped. A step shows `running` only while its command runs: a
cancel during the resolve skips it.

Dictation is not a command. A hold that starts with the focus in a field that
`dictationTargetOf` accepts sets `voiceDictation` and never makes a plan, a heard phrase or a history row. `hearTranscript` routes each transcript
to `hearDictation`, which finds the hold by its capture (two holds in a row each
write their own words, and an answer of no open hold is dropped), writes the text through the field's setter only
and ends the hold on a final, an Esc or a fault. A failed final puts the old
text back and shows the error as a failed line. A field that waits to
save (`awaitLastWords`) keeps the text it has, and no line shows. A final that arrives after the field left the page (a session change unmounts its box) writes nothing anywhere and shows the same line. The field carries `data-dictating` while its hold runs, and `PromptField` reads Listening in place of its placeholder.

The history is one `voice_turns` row per phrase, written at the start of the
tool loop, after each round and after each outcome through `writeTurn`, the one
function that owns its storage: it saves the row first, changes the store only
after the save and drops the answer of an older write of the same turn. When the newest
write fails it shows the last one that did save (`turnWrites`). The
store keeps `voiceTurns` by id and `voiceTurnIds` newest first, so a row
subscribes to one entry. The loop and its plan share one id, so one phrase is
one row. A turn that read untrusted text keeps `isTainted` once set, and the
summary fold gets only the lines the app wrote for it (`turnLineOf` with
`isForSummary`): what was said, the reads, the steps and the outcome, never the
answer or a question the model wrote. The conversation is one `voice_threads`
row per topic. A phrase keeps the topic it was said in: `ensureVoiceTopic` gives
its id before the phrase starts, on the loop and on `PlanRun.threadId`, and
`notePlanTurn`, `noteAskedTurn` and the loop pass it to `recordVoiceTurn`,
which takes no null: a turn never goes to "the newest topic". The first
phrase of a workspace has no topic yet, so `ensureVoiceTopic` holds a new one in
memory and nothing is written until a turn lands in it. A phrase that did
nothing leaves no row, so no empty topic shows in the chat or counts among
the twenty kept. Every write goes through `saveVoiceThread`, a compare and
swap: it reads the row, applies the change, and writes only where the stored
row is still the one it read. If another window wrote first it reads again
and applies the same change, four times at most, then fails with the error
of a failed save. Recording a turn, a picked option, the fold and the close
of a topic all pass through it (`write` in `threadActions`). A fold is
dropped when the summary or the turns it read are no longer there. The result
goes in `voiceThread` only when that topic is the one in front. A late answer
after a workspace change or after New topic is saved in its own topic, keeps
that topic's `lastAt`, and closes no other one. A row copied from
the old `voice_history` has no workspace or thread. Each step keeps its ids
and its inverse call. `undoHistoryEntry` undoes the steps of an entry in
reverse, through the undo stack in the same run and through the saved inverse
after a restart, when `pre` still passes. `registerUndo` wraps the stack entry
so the global undo marks the same step through `markStepsUndone`; once its undo
id has left the stack, a row never falls back to the inverse in the same run.
`loadVoiceTurns` runs once at boot
and marks a row still running as stopped.

## The control lane

Yes, no, cancel, the second one, try again and undo that answer a card or the
plan; they are never part of a plan. `submitUtterance` matches them with
`controlOf` before the coordinator sees the words and runs them through
`runControl`: confirm the waiting step, pick a candidate, cancel, retry the
failed step, undo the latest entry of the workspace in front. When nothing waits for them the words go to
the coordinator as usual. `startPlan` refuses a plan that holds a control
command. The palette keeps them in the map as commands that refuse to run.

## How a spoken name becomes an id

`resolveSpokenArgs` in `features/commands/resolve/` is the real `ResolveArgs`.
The model only sends the words. The app reads one index per kind from the store
snapshot the step was given, scores it, and decides:

- **One match** with a clear margin over the second resolves. Two or three
  close ones stop the step with a clarify (up to three candidates, each with its
  project and last activity). With none, `nearEntriesOf` looks for a title that
  shares a rare word, by letters or by sound (`soundScoreOf`), and the step asks
  with those names (`isNear`). The fast lane reads a near name as no match. When
  none is near, the step fails in plain words ("No session matches
  "webhooks"."). The resolver never guesses between two.
- **Risk** is part of the request. A `confirm` command clarifies whenever more
  than one name matches, even when the first is far ahead.
- **Matching** folds case and accents, joins and splits words ("legger core",
  "ledgercore"), compares a phonetic key, takes a word that only sounds close
  when the name has another word that agrees, reads number words in Italian,
  English, Spanish, French and German, and knows place and lens aliases in the
  same languages. A number is tried on pull requests first.
- **A pull request** is keyed by owner and name and number
  (`northwind/ledger-core#42`). The bare name is only its label and spoken
  alias, so "ledger-core 42" clarifies when two owners have one. The resolved
  pull request keeps the mount that holds it, and its confirm card, head check,
  write and retry read that mount, never the active one.
- **"This"** (and "questa", "qui", "current") is the session on screen, read
  once when the plan starts and stored on the plan. **"That"** and "it" (also
  "that PR", "quella card", "la sua PR") are what the latest step touched, then
  the newest thing of that kind in the conversation focus (`focusValueOf`, the
  step marks `fromEarlier`), then the screen. "This" falls back to the focus
  when the screen has nothing. `{ from: "stepN" }` is the outcome of step N.
  When there is nothing to point at, the step asks instead of guessing.
- **The screen default.** An argument marked `isScreenDefault` takes the
  object on screen when the phrase names none: the session, the pull request
  that session shows, the review comment open in the drawer, the branch the
  session shows, the terminal tab in front and the file open in the file
  drawer. The workspace is the one on screen when the plan was made
  (`ScreenContext.workspaceId`), so a switch while an earlier step waits moves
  nothing. A review comment with none open is the only open one of the session,
  or a clarify.
- **What only the screen says.** An argument marked `fromScreen` takes a key of
  `ScreenContext`, read once when the phrase starts and kept on the plan. The model
  never sees it and can't fill it. `list.ask` uses it for the Slack thread or the mail
  that is open (`askKeyOnScreenOf`). The page on screen puts its own press in
  `openAsks` (`useOpenAsk`), and the command calls the one with that key. So a
  spoken question has the limits of a typed one, and a thread left in the meantime
  gets a refusal, never the next thread. `list.look` does the same for a thread, with
  the key of `lookKeyOf`. `pre` also gets what was said, so both refuse when the person
  names the other kind (`openKindSaidOf`), such as "this mail" with a thread open.
  Both listen right after the verb. `list.look` then listens in the whole sentence, and
  `list.ask` doesn't, since a question can name a mail.
- **A branch action that pushes, closes or deletes** reads the git status again
  when you say yes and refuses when it changed since the card.
- **Settings keys, models and lenses** come from the `choices` the command
  declares for the argument, so a command that takes one must declare them.
- A spoken ordinal ("la prima", "the second one", "2") is read by `ordinalOf`.

## The terminal

The terminal tab in front is `frontTerminalOf`: the docked tab, the focused
panel of a split, or the tab `shownTerminalOf` gives, the function the panel
itself selects with. The screen default, `look.terminal`, `terminal.closeTab`
and the tab index all read it, so two open tabs with none picked still have a
tab in front. `terminalSelection` is written only by a restore, so nothing may
read it alone.

What a tab does comes from `terminalFacts`, a cache `refreshTerminalFacts`
fills from `terminal_list_live` and `terminal_snapshot`, in the `prepare` of
each terminal command and before a terminal look. `terminalWaitOf` reads a fact
as `atPrompt`, `running`, `waiting` with the last line as the question,
`secret`, `ended` or `unknown`. `secret` is the echo off with line input
(`terminal_input_mode.rs`), or a last line that asks for a password, a token
or a passphrase. That line is read before every other answer, the idle shell
included, where it must end with a colon or a question mark so a prompt like
`secrets >` stays `atPrompt`. No command types into a `secret` tab. A fact whose foreground
or echo flag came back null is `unknown`, never `atPrompt`: a command opens
another tab, and a key or an answer refuses with the words of
`terminalUnreadOf`, at the plan and again at the yes. Ctrl C alone types
nothing, so it stays possible there behind its card. A shell can ask by itself
at start (an update, `[Y/n]`): no program runs in front, yet the tab is
`waiting`, so a key answers it and a command opens another tab.

- `terminal.press` takes keys from a closed set (`terminalKeysOf`), at most
  six. It runs at once when the person said the key and the tab is `waiting`
  and on screen (`isTabOnScreen`). Ctrl C, a tab that is not `waiting`, a tab
  that is not on screen and a key the person did not say ask first. That last
  rule is `gateStep`: a command that declares `isSaid` and gets false asks,
  in a clean conversation too. `startPlan` puts the words of the person on its
  `PlanRun` as `said`, so the fast lane answers `isSaid` like the loop does.
  The card of a tab that is not on screen names the tab and its question. A
  key the person said goes at once to the tab on screen after a read of
  outside text too: `isSaid` compares the raw sentence,
  never the corrected one (`areKeysSaid`), whole keys in the order asked, never
  their bytes, so "press down" does not say Esc. A sentence that negates the
  key ("non premere y", "don't press y") does not count.
- `terminal.answer` types one short line and Enter. It is `confirm` whatever
  the phrase says, and refuses a shell at its prompt.
- The question a program printed is text from outside. `quote` names it and
  `gateStep` keeps it on the step as `quoted`. `stepResultOf` then marks the
  result untrusted, so the loop fences it, and sets `isTainted` before the
  round that reads it. The memory and the failure reason say `a question` in
  its place (`unquotedOf`), so a plan no model read after leaves no taint.
- Both keep the tab, the state and the question in `seen`, read the fact again
  at the yes and refuse with `TERMINAL_MOVED` when one changed. After the write
  `settleTerminalOutput` waits for new output, at most ten short polls.
- `terminal.newTab` opens in the place `terminalPlaceOf` gives: the terminal in
  front when the phrase names no other session, else the session.

## A spoken shell command

`terminal.run` is `confirm` through its declared risk, whatever the phrase
says, and has no undo. Its card shows the exact line and the folder, and `seen`
holds the place, the mount, the folder and the line, so a changed place, mount
or saved script refuses. The line is one line of text: an empty one or one with
a control character fails the step. `terminalRunTargetOf` picks the place. The
tab in front takes the line when its shell is at the prompt and the phrase
names no project, and the card says where that tab was opened, because the
shell may have moved since. That write starts with a line kill, so characters
already typed at the prompt are not joined to the command. A busy tab in front gives a fresh tab of the same
owner. A named project gives its mount in the session, or its own folder in the
workspace terminal when no session mounts it. A saved script of that project
whose name equals the spoken line wins and runs through `startScriptRun` like
`script.run`.

## Projects to main

`project.updateMain` calls `pullRepoBases`, the action behind the pull of the
Projects panel, for one named project or every repository of the workspace. It
is `act` with no undo: `checkout_update_base` only fast forwards main and never
forces, which is why the panel asks nothing either.
A project where an agent writes on the base branch is refused with the reason
(`checkoutWriterOf`), from every door. The answer holds one line per project from
`pullBaseSummary`. A phrase that
read text from outside still asks first.

## The map is covered by a test

`commandMap.coverage.test.ts` lists every plain registry action, every kind
that builds actions from facts (`adapted:<noun>`), destination, menu id and
shortcut, plus every store-only write in `commandMap.storeOperations.json`
(`store:<op>`), the ones no button, menu or shortcut reaches. Each is mapped,
or listed in `commandMap.exclusions.json` with a reason from a fixed list or
"covered by" an existing command. A new one in neither fails. A covered pair
whose labels share no word needs a one-line why in
`commandMap.coveredWhy.json`, and a why with no pair fails. The reason "not by
voice: a misheard change costs too much" is kept for the permission mode and
force push keys only.
An action that works on a selection only an open view holds (a diff hunk, a
file row of the tree, a draft line comment, a commit row of the history plan, a
next step card of a session, a row of a menu, a link, a decision or a check in
a list) is excluded with the reason that
says so: the voice opens the view, the keys there do the rest. The one
exception is the Next step card: `useVoiceMoves` registers the cards on
screen (`registerShownMoves`), and `suggestion.run`, `suggestion.notNow` and
`suggestion.talkWithAuto` act on them. `commandMap.confirmGate.test.ts` drives
every confirm command and checks nothing runs before yes.

## Tools

The voice model will run a short loop of tool calls. The registry in
`packages/core/src/voice/tools/` lists what it may call. One entry has a dot
case `name`, a one-line `description`, an `args` schema in the shape of
`VoiceCatalogArg`, an `access` and `isUntrusted`. `toolLinesOf` turns the
registry into the prompt lines, one section per access and one more for the looks
that give untrusted text, and a snapshot test keeps them stable. A look with
`isClosed` cannot read now: `closedLooksOf` gives the first tool of a private read
that is off or not connected one short line with no args, and leaves its other tools
out. The model can still call that one, so the gate asks for the yes or the read says
why. A connection that was not read yet counts as connected.

- **`look`** reads. It never changes anything.
- **`do`** changes something. Every command of the map that is not a control
  becomes one do tool, named by its command id, through `commandToolsOf` in
  `features/voice/tools/`. Its args come from `voiceCatalogOf`, so the model sees
  the same arg names as in the catalog. A do tool runs through `runVoicePlan`
  and its gates, never around them.
- **`ask`** puts one question with two or three choices to the developer.
  **`say`** gives the final sentence and may point at an object. Both are
  declared here. Their handlers belong to the loop.
- **`isUntrusted`** marks a read of text that came from outside: a check log,
  a terminal, a transcript, a page, a diff (`look.checkLog`, `look.terminal`,
  `look.transcript`, `look.page`, `look.diff`, `look.tasks`, `look.task`,
  `look.mails`, `look.mail`, `look.meetings`, `look.report`, `look.said`,
  `look.threads`, `look.thread`).
  After one of them, the loop asks for a yes before every write. The one
  exception is `canRunAfterOutsideText`, set on the theme, the glass look and
  the zoom commands only. `commandMap.confirmGate.test.ts` lists them. After a
  mail, a meeting, a task or a Slack thread (`PlanRun.isReadOfOthers`) they ask too.
- **`hasOutsideTitle`** marks a read that found a title somebody else may have
  written: `look.pullRequest`, `look.session` and `look.calendar`
  when they return a pull request, a task or an event. Those titles and the
  place of an event come back fenced, and the phrase counts as one that read
  text from outside.

The look tools are pure readers of the store snapshot they are given, one file
each in `features/voice/tools/look/`: `lookScreen`, `lookSessions`,
`lookSession`, `lookPullRequest`, `lookBoard`, `lookCalendar`, `lookSettings`,
`lookWatches`, `lookTerminals`, `lookProjects`, `lookWorkflows`, `lookUsage`,
`lookStorage` and `lookGuide`. Before a look that needs a
fresh fact, `warmLooks` reads it once, bounded in time: the terminal facts for
`look.terminal` and `look.terminals`, the base divergence for `look.projects`
when the last check is older than a minute (`loadRepoFacts`), and the guide index for
`look.guide` (`loadGuideIndex`, a lazy chunk). `look.workflows` loads the saved workflows and
`look.storage` a measure older than ten minutes. `warmNamedLook` loads what a handle
names: the page of a pull request, the chat of an agent, the changes of a session.
`look.guide` is the only source for a
question on how the app works: the guide chapters and the body of the feature pages,
never their contributor part. Its handle has the kind `guide`, which `say` shows as a
row that opens the chapter and which never joins the focus. A guide that did not
load fails the look with "The guide can't be read right now", never with "the guide
has nothing" (`runLookTool`). A fact nobody could read comes
back as `unknown` or `null`, never as no or zero. They reuse the answer builders (`pullRequestReadOf`,
`boardLanesOf`, `needsYouOf`, `spendOf`, `workLinksOf`) so a
number is computed once. A row of `lookSessions` carries the pull request with its
checks and whether the Lead works or has finished, so "the session with the
failing checks" takes one look. A list holds at most 12 rows. A store with nothing in
it reads as an empty list, never as an error. The screen reader gets the focused
field kind from its caller, and the settings reader gets the theme from its
caller, because neither lives in the store. The settings reader also lists
every entry of `VOICE_SETTINGS`, the registry `setting.set` writes, so the model
sees the current value of each setting it can change from one source.

The untrusted readers live in `features/voice/tools/look/untrusted/`. Each
returns `{ text, source, isTruncated, concluded }`. `text` is cleaned of ANSI
codes and control characters, cut to its cap and goes to the model only inside
`untrustedBlock`, because the loop fences every result of an untrusted tool.
`concluded` is one line the app writes itself, with counts and file names and
never a quoted line, and it is what the thread shows. A source that is missing
reads as `text` holding the reason and `concluded` starting with `Not available`,
never as a throw. The caps are in `UNTRUSTED_CAPS`. The prompt keeps the first
`VOICE_LOOP_LIMITS.resultChars` of a read, so `tailReadOf` cuts a log or a chat
from its start until the end fits.

- `look.tasks` searches the tasks, issues and errors of every connected tracker. No
  tracker has a path of its own above `features/voice/tasks/hosts/askHost.ts`.
  `warmLooks` runs `loadTaskFind`, and the reader prints what `taskFinds` holds.
  - The words become stems: noise words go, a plural or a final vowel goes, and
    a name in camel case, a file name and a route split into the same parts (`taskPhraseOf`). A record fits when every stem of `query` or of
    `gloss`, its English form, starts one of its words. A title match comes before
    one in the text, then the newest.
  - The records come from `trackerSources` first. A host is asked only when nothing
    held fits, when that tracker was never read, or when the state asked for is not
    `open`, which is all the feed keeps. Each host has six seconds and they run side
    by side, so a slow one costs only its own rows. The repositories of one host stop half a
    second earlier (`timeUp`), so one that never answers doesn't cost the rows of the others.
  - The commands are read only and use the hosts the trackers already have:
    `linear_search_issues`, `jira_search_issues`, `gitlab_search_issues`,
    `sentry_fetch_issues` (the message, then the file, then the route),
    `bitbucket_list_pull_requests` and `searchIssues` for GitHub, one repository at a
    time. GitHub and GitLab search issues only, and the line of `searched` says so.
  - A word that looks like a code (`NW-42`, `#57`) is looked up first, for three
    seconds. A project the person names narrows it, a state does not: a number names one
    task, done or not. When no task has it, the words are searched as usual, so `utf-8` is no
    dead end.
  - Linear and Jira tasks name no Goodboy project. When a project is asked and none
    of their rows holds it, the rows stay and `searched` says the project was not
    applied.
  - `searched` names each tracker with how many records were read, and `notSearched`
    each one that failed and why, one repository of a host included. `nearest` holds up to three records that fit in
    part. So a partial read never sounds like "none".
  - With no words it lists the open ones assigned to the person, and `alsoOpen`
    counts the errors and pull requests that have no assignee to match.
  - Slack is no tracker. A question that names it gets `SLACK_IS_IN_TEAM`, which
    points at the Team page.
- `look.task` opens one by its handle: state, person, age, the first 900 characters
  of the text and the last three comments. For an error it gives the count, the
  people, the place and the top of the stack, the frames of the app first
  (`taskStackOf`). A host that fails leaves what is held and says what was not read.
- `maskReadKeys` covers keys and tokens in the words of a task before they are
  cut (`taskTextOf`). `maskKeys` covers the title a topic or a step keeps.
- A record found this way has no row in `inboxRecordIndex`. `knownRecordOf` reads
  both, and `newestRecordOf` picks the later version of one key, so `record.open`, `record.launch` and the Tasks page find it. Two workspaces
  can hold one key, so `indexedRecordOf` looks in the current one first. A focus on
  such a record that the model calls `task.open` moves to `record.open`
  (`retargetIssueStep`).
- `look.checkLog` takes a pull request handle and a check name. It reads the
  lines the PR page already keeps in `checkLogs`, at most 60. When the log was
  never loaded it calls `readCheckLog`, the loader the PR page uses, and says to
  look again.
- `look.terminal` takes an optional terminal tab handle, else the tab in front.
  It reads the scrollback the terminal registers in `terminalText`, or the Rust
  scrollback when the tab is not drawn, last 60 lines. It adds `shell`, the
  state from `terminalWaitOf`, and `question`.
- `look.transcript` takes the handle of an agent or a Lead and reads the last 40
  lines of its chat from `state.transcripts`, through `transcriptTurnsOf`. A chat
  that is not in memory is loaded first and stays unread.
- `look.page` reads the text of the page in the browser panel of the session in
  front, at most 4,000 characters, through `browserHost.pageText`, the call that
  also sends a page to an agent.
- `look.diff` takes an optional session handle and an optional file. It gives
  the changed files with counts, or the hunks of one file, at most 6,000
  characters, through `worktreeChangedFiles` and `worktreeDiffFile`.
- `look.mails` takes an optional query. It lists at most 10 mails of `mailLooks`,
  the rows **For you** or the ones that match, never a closed mail or an imitator.
- `look.mail` takes the handle of a mail. `warmNamedLook` calls `loadMailLook`,
  which reads the whole mail and judges it again before any text goes out. Its
  code and its locks load together on the first mail read (`mailLookActions`).
- `look.meetings` takes an optional query and range. It lists at most 8 meetings
  with a report or a transcript, from `searchMeetings` over `meeting_search`. The
  first question fills that table from older meetings, for 5 seconds at most.
  Until it is done the result starts with `isStillReading`.
  `meetingTokensOf` drops the small words of a question and keeps short names. A
  Chinese, Japanese or Korean word is looked for anywhere in the text of the 200
  newest meetings of the range (`meetingHitsSql`), because the index splits on
  spaces. A query with no word in it says so and lists nothing. `meetingLineOf`
  covers codes and keys in the whole report first, then cuts the one line.
- `look.report` takes the handle of a meeting and a part: `summary`, `decisions`,
  `actions`, `questions` or `all`. With no report it says so, and `answerItemsOf`
  puts **Create report** under the answer, in the chat only: the floating card
  leaves too soon for it.
- `look.said` takes a meeting, a query and `why`. It gives passages with speaker
  and time, 3 for the whole phrase however many times it runs (`passagesLeft` of
  `phraseReadsOf`). With `why` `notInReport` it refuses until `look.report` ran in
  the same phrase; `whoSaid` skips that. An empty search says it did not find it,
  never that nobody said it.
- While a call is recorded (`LIVE_CAPTURE_STATES`) the three reads say so, and
  nothing offers a report.
- `look.threads` takes an optional query, a channel, `show` (`waiting` or `named`) and
  a range. `named` gives one line per message that names the person or a group of
  theirs, with who, the channel, when and the words: the newest of each thread first,
  then the others. A query that is only their own name counts as `named`
  (`isOwnNameAsked`), and a query that no mention holds gives them all with
  `notMatched`. Only the last `named` look fills the rows under the answer. A channel
  or a thread that failed is counted in `notRead`, and with nothing found and nothing
  read the look is not available (`missedReadOf`). It lists at
  most 10 threads of what the Team page holds, from the public channels the person
  follows (`openChannelsOf`). `slack_public_channels` asks Slack about the channels of
  those threads first, and one that turned private or got no answer is left out. An
  empty search says it did not find it, never that nobody said it.
- `look.thread` takes the handle of a thread. `slack_public_thread` checks the channel
  and reads the replies right after, in one call, and reads nothing when the channel
  is not public. It gives the first message and the newest that fit 1,700 characters.
- Both drop an answer for another person or another Slack (`isSamePerson`). A thread
  on screen that they may not read gives one line that says to ask in the thread
  itself, with no name in it.

Mail, meetings and Slack threads are private reads. `PRIVATE_READS` in
`features/voice/privateReads/` names the tools, the words and, for a read that is off
until the person turns it on, its `consent`: the setting, the title and the question.
A new private read is one entry there, its id in `PRIVATE_READ_IDS` and one line per
tool in `PRIVATE_LOOKS`. Everything below reads those tables.

Before a round reads, `readGateOf` takes the setting from the database. Off, or with a
provider in the order nobody was asked about, it ends the phrase with a `consent`
item and reads nothing. When every provider in the order was refused (`refused` of
`consentAskOf`), the phrase ends with the line of `noReaderLineOf` and asks nothing;
Accounts keeps one **Allow** per refused provider. The setting holds the allowed and
the refused providers. The
yes is a press, never a word: `changePrivateRead` saves it with `swapSetting`, which
writes only over the value it read, so a yes never lands on a no of another window.
Then `answerAfterConsent`
says the phrase again in the same turn. A phrase that already did a step is not said
again, so the step can't run twice: `consent.again` asks the person to ask again.
The `consent` item keeps `isOpenMic`, so a phrase of the open microphone comes back as
one and still asks before it starts work. In another workspace nothing is said again.

A private read changes four more things, all from `privateReadOf`:

- `voiceModelComplete` gives the rest of the phrase only to a provider with
  `canRunWithoutTools` that `mayReadOf` finds allowed, and throws the line of
  `noReaderLineOf` when there is none. It reads the setting again before each call.
- `keptEntryOf` (the database row) and `keptTurnOf` (the thread, so the next prompts
  and the fold) take out the answer and every step that was not done. The card keeps
  them in memory. With a read that has a `consent` they also turn a done or undone
  step, the outcome and the end line into the name of the command (`commandNameOf`)
  and drop the rows, and the open confirm of `voiceTurnInputOf` is that name too. The
  inverse of a step stays in the row, for Undo.
- `plainAnswerOf` makes the answer plain, with no link label and no image.
- `mail.draftReply` and `team.draftReply` run without a yes only when `isSaid` finds
  the goal in the words of the person. The confirm shows a goal that is not theirs.
  After a read of text from outside in the same phrase, `team.draftReply` asks
  whatever the words are (`isHeldAfterOutsideText`): a thread can hold the very
  words that the person said.
  `list.ask` does the same with the question. It is done when the question is asked,
  and its answer never comes back to Fido.

`notePlanTurn` and `noteAskedTurn` save the mark of outside text with the turn, so
a plan that stops halfway still counts in `isMemoryTainted`.
A question about a step of `mail.*` or `team.*` is kept as a read of the mail or of the
Slack threads, also with the switch off, so its options never go into the next prompts.

`runLookTool` answers at once, so a source that needs a Tauri call is read in
two looks. The first starts the read and answers `Not available`, with the
reason that it is loading. The result lands in `untrustedCache`, keyed by
target, valid 15 seconds, and a late answer for an old request is dropped
(`begin` and `finish` with a token). The second look reads it. The model has
rounds enough to look again. Tests: `look/untrusted/untrusted.test.ts`.

A look result holds named fields, words and handles. It never holds an id. An
object is named by a **handle** (`s1` for a session, `pr1` for a pull request,
`a1` for an agent, `t1` for a tracker record), kept in a handle table made once
per phrase (`createHandleTable`, `handleTableOf`). The same object gets the same
handle for the whole phrase. A do tool takes `{ "handle": "s1" }` for an object
arg, next to `{ "spoken": ... }` and `{ "from": ... }`. The resolver maps it
through `ResolveRequest.handles` to the id or pull request ref the table holds,
and fails the step on a handle that is unknown, of another kind than the arg,
or given to a text arg. `parseVoiceTurn` still rejects anything that looks
like an id (`looksLikeId`), and a handle must match the short handle shape.

## Loop

A phrase the fast lane cannot place runs a loop of rounds in
`store/slices/voice/runVoiceLoop.ts`. One phrase gets at most 4 rounds and 8
tool calls (`VOICE_LOOP_LIMITS`). A round is one model call through the
`voice_coordinator` task through `runHelperTask`. A round that fails moves to
the next provider the workspace order has On or Backup, and the answering
model lands in `voiceAnsweredBy`.

### How a round reaches the model

`voiceModelComplete` asks a `VoicePhrase` (`warm/createVoicePhrase.ts`) first
and falls back to `runAuxOneShot`. The provider is always the one the user's
order picks for `voice_coordinator`; speed never changes it. One function,
`voiceModelOf` (`apps/desktop/src/store/slices/voice/voiceModelOf.ts`), resolves that model for
the loop, the spare, the folds and the model picker, and `voiceWorkspaceIdOf`, in a file of its own,
gives the look tools the same workspace: the open session's workspace, else
the phrase's, else the current one. A phrase said on the Board, Home or the Fido
chat follows the order of its workspace, never a default provider. Each provider
carries a `warmTransport` in `providerFlags` and `isWarmable` reads it:

| transport       | providers                                                                                                                                                                                                                          | adapter                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `streamJson`    | anthropic                                                                                                                                                                                                                          | `voice_warm/stream_json.rs` |
| `acp`           | copilot, opencode, openrouter, moonshot                                                                                                                                                                                            | `voice_warm/acp.rs`         |
| none (one-shot) | cursor (no live run has shown its tools stay off), codex (its app-server can start a read-only command before a stop reaches it), gemini (`agy` ACP not verified), custom and acp (the start carries no endpoint or agent command) |                             |

- **A limit on every call.** `withCallLimit` gives one call 25 seconds
  (`VOICE_CALL_LIMIT_MS`), the warm try included. The slowest good answer
  measured on any provider took 24, and 99 of 100 took under 10. At the limit it
  sends the same two cancels as Stop, drops a late answer and counts as a
  timeout, so `runHelperTask` moves to the next provider. A chain starts no new
  call after 45 seconds, which leaves a second provider its full 25.
  `voiceSilentProviders` then keeps the silent one off the front for 3 minutes.
- **One warm process per phrase.** Rust (`voice_warm.rs`) owns the child and a
  `WarmAdapter` per transport: `open` (handshake), `ask` (one message, one
  reply with first byte and total). The commands are `voice_warm_start`,
  `voice_warm_ask`, `voice_warm_close` and `voice_warm_cancel` (by `runId`,
  which Stop sends next to `summarize_cancel`). An adapter that cannot open
  fails the start and the round runs one-shot.
- **Stream JSON** starts `claude` with `--input-format stream-json
--output-format stream-json --verbose` and the lean flags of
  `warm_voice_args`: `--strict-mcp-config`, `--no-session-persistence`,
  `--disable-slash-commands`, `--tools ""`. One user line, then the `result`
  line. The one-shot side jobs carry the same lean flags.
- **ACP** starts the agent (`opencode acp`, `copilot --acp`) in a scratch directory, runs `initialize` and `session/new`,
  and keeps the one session for the phrase. ACP has no system prompt field, so
  the persona rides the first `session/prompt` only. After `session/new` the
  adapter sets, from its config options (or the older mode and model lists), the
  read-only mode, the model the user's order picked and the effort when the
  agent exposes one. A model the agent does not offer fails the start. Every
  `session/request_permission` is answered with a reject option. A sign-in
  error at `session/new` fails the start; the adapter never calls
  `authenticate`.
- **A model that reads your words has no tool of its own.** A round can carry
  text somebody else wrote, so a CLI must not read a file or open an address
  for it. Tools are off at launch, warm or one-shot: `--tools ""` for Claude,
  an empty `--available-tools=` for Copilot, and for the opencode family and
  Cursor the rules of `tools_off_env`
  ([cli-flags.md](../providers/cli-flags.md#a-side-job-without-tools)). As a
  second guard the ACP adapter stops the process on any `tool_call` or
  `tool_call_update`, whatever its kind, and the round runs one-shot.
- **Round 1 sends the whole prompt, later rounds the delta.** `buildVoiceTurn`
  returns `followUp` when given `sentResults`: the round line and the results
  the model has not seen. The process keeps the earlier rounds. The retry after
  an invalid answer appends its reason to the follow up.
- **A spare hides the start.** `createWarmPool` keeps at most one spare process,
  keyed by provider, model, effort and system prompt (`voiceSystemPromptOf`
  needs no do tool, so it is known before a phrase). The loop and `ensureVoiceSpare`
  take the closed looks from the same function, or the spare would not fit.
  `ensureVoiceSpare` loads the prompt on demand (`sparePromptOf`), and only the
  newest ask starts a spare: `closeVoiceSpare` cancels one still loading. A spare starts
  only on intent: `useVoiceSpare` when the Fido pane opens,
  `useVoiceControl` on the hold, and a phrase that ends closes its process and
  asks for the next spare. App start spawns nothing. A model change replaces
  the spare on the next start. The spare closes after 10 idle minutes and when
  voice unmounts. A phrase
  never sees the context of an earlier one.
- **A dead or silent process falls back.** No `result` inside
  `WARM_ROUND_BUDGET_MS`, an exit or a failed start closes the process, logs a
  warning and runs that round and the rest of the phrase one-shot with the whole
  prompt. A provider error in a `result` line is not a fallback: it is the
  error of the round, like the one-shot exit code.
- **Timing.** The eval report prints `start/first/total` per round. Tests:
  `warm/createVoicePhrase.test.ts`, `warm/createWarmPool.test.ts`,
  `voiceLoop.warm.test.ts` and the `voice_warm` unit
  tests in Rust (`acp_tests.rs` drives a fake agent).
- **Live probe.** `VOICE_WARM_LIVE=1 VOICE_WARM_LIVE_PROVIDERS=anthropic,opencode cargo test --lib voice_warm::live_probe -- --ignored --nocapture` (from `apps/desktop/src-tauri`; optional `VOICE_WARM_LIVE_MODEL_<PROVIDER>` and `VOICE_WARM_LIVE_ROUNDS`, default 3) times the real adapters against the one-shot path (`voice_warm/live_probe_tests.rs`).

`buildVoiceTurn` writes the round prompt. Its size does not grow with the
thread: the topic summary, the last 6 turns, the focus refs, the screen, the
open watches, the open confirm and the results of this phrase only. A turn is
one line from `turnLineOf`: its day and hour, what was said, the one line
conclusion of each read, the result of each step, the answer shown (400
characters at most) and a question asked back with its options and its pick.
Every part is cut by `VOICE_MEMORY_LIMITS`, and `turnLineOf.test.ts` checks that
60 turns give the same prompt size as 12. The whole block stays inside
`untrustedBlock`, and a `Now:` line follows it.
`parseVoiceTurn` reads the answer, `{ "calls": [...], "final": true }`. A round
holds look calls and do calls, or one `ask`, or one `say`. It refuses an id, an
unknown tool, a look call that names an object in words and a ninth call. A
look tool takes handles only. The old `{ "steps": [...] }` shape still parses as
final do calls. One invalid answer gets one retry with the reason.

- **Looks** of a round all read one snapshot of the store. A look that fails
  becomes a result line, never the end of the phrase. A look with the same meaning
  as an earlier one is not read again: `newLooksOf` points back to that
  result, until a do step ran in between. A read of untrusted text
  sets `isTainted` on the loop, and `gateStep` then asks before every do step of the
  phrase that changes something, through `PlanRun.isTainted`. A step that only
  opens a place of the app runs at once. `browser.open` asks when `isLeaving`
  says the address is not on this computer, because an address can carry words
  out. It also asks, in a clean conversation too, for an address the person did
  not say (`isSaid`): a known site by its name, or the address itself, runs. The answer of such a phrase stays in the memory, so the taint is carried:
  while a tainted turn is among the turns the model gets (`isMemoryTainted`), a
  do step of a later loop asks when its command has no undo and is not `read`,
  or leaves this computer. A step forced this way carries `reason:
'outsideText'` on its pending confirm, and the card says so. A fast lane plan
  is not gated: no model read the memory to make it. A pressed option is sent as a
  phrase of the person, so `afterOutsideTextOf` turns a question with options into
  a plain answer while the loop or the memory is tainted. Free text fields of a look result (titles)
  come back inside `untrustedBlock`.
- **A loop that stops short is a failure.** After two answers that do not parse, a
  `notForMe` after a look, or a limit, `missedLineOf` writes the line and
  `foundItemsOf` keeps the rows the looks brought. The `end` item carries
  `isStopped` when steps ran before, so `cardViewOf` never draws it green. A last
  round of steps without `final` is a limit too: the model still had something to say.
- **Dos** become steps of one plan, appended round after round, and run by
  `runVoicePlan` with every gate. `onlyIf` on a step names an earlier step and
  `ok` or `failed`. A step that waits on an outcome stays waiting after a
  failure, and a condition that is not met writes Skipped with its reason.
- **A confirm or a choice pauses the loop.** `runVoicePlan` calls
  `PlanRun.onSettled` only when the plan has no step left to wait for, so a
  yes through `confirmStep` resumes the loop from the paused round. `cancelPlan`
  ends it with a `Cancelled.` line. `cancelVoiceLoop` does the same for Esc.
- **One answer is kept.** A new phrase takes `LOOP_KEY` and `PLAN_KEY` and
  cancels the model run of the older loop. A model answer that lands after a newer
  phrase took the loop is dropped. A new heard line alone does not end the loop.
  A plan waiting for a yes keeps its own claim, so a yes still runs it after a
  newer phrase answered.
- **Heard.** The first answer may carry `"heard"`, the sentence as it was
  meant. `heardFixOf` takes it only for a spoken phrase, when at most 30
  percent of the letters changed and at most one word was added. The turn and
  the memory then keep the fixed sentence and a `heard` item keeps the raw
  words. The shortlist, the control lane and `settleGuessedSteps` read the raw
  words, so a fix never picks a command or skips a yes.
- **Own words.** An arg with `ownWords` never keeps the text of the model.
  `withOwnWords` takes the raw phrase without the opening said to the assistant
  or a false start before it (`withoutFalseStartOf`), and the whole phrase when in
  doubt. A correction drops what stood before it only when that reads as a short
  request, never a fact or a prohibition. Fillers and repeats go only from spoken
  words, and never inside quotes. Words are cut, never changed. When the phrase is only a yes, it takes the
  one in `voiceAskedAbout`, set when the question was asked and dropped by the
  next phrase, by a yes on the card and after ten minutes. With none, the text is
  the assistant's and says so. The model may add a `note` on `lead.send` and
  `agent.message`; it goes under the words with the name of the assistant.
- **Turn items** sit on `voiceLoop` for the UI: `read` (tool, label, one-line
  conclusion, `isUntrusted`), `action` (the step index), `choice`, `answer`
  (markdown, refs, `asOf`), `heard` and `end`. Reads have no number and no undo. The
  history and the thread record one turn when the phrase ends.
- **The dock pane reads the turns.** `AssistantPane` draws the stored items of
  each `voiceTurns` row and the live plan of the same id. A pick on an open
  `choice` goes through `pickTurnChoice`: it writes `picked` on that turn, and
  only after the write succeeds it submits the option as a typed phrase. A
  second pick on the same turn does nothing. Row Undo calls `undoHistoryEntry`
  with a `stepIndex`, so it undoes that step and no other. Keys while a plan
  waits are Enter, Esc and 1 to 3, behind the typing guard. Enter also confirms
  from the chat's own box while it is empty (`useBoxEnter`).

A failed step does not end the phrase: the next round sees `Failed: <reason>`.
A retry of a step runs through the same plan and never runs a done step again.

### How a round picks its tools

The full do list is every command of the map, about 65,000 characters, so a
round sends a shortlist. `turnShortlistOf` builds it once before round 1, through
`shortlistOf` in `features/voice/shortlist/`, and the loop keeps it for the
whole phrase.

- **Match.** The words of the phrase are cut to 5 letters (`wordsOf`) and
  scored against an index of every command (`commandIndexOf`): the id, `verb`,
  `keptNoun`, the summary, the labels and aliases of its choice args and every
  Italian and English example phrase. A rare word counts more than a common one,
  a word of `VOICE_VERBS` counts 1.5 times, and a command that matches more
  words of the phrase wins. `ALIAS_GROUPS` adds synonyms in both languages
  (`kill` for `stop`, `elimina` for `delete`), and a tracker key such as NW-42
  adds the task words. A name `snapNamesOf` finds in the phrase is dropped from
  the match, so a project called review-tool does not pull in every review tool.
- **Clauses.** A phrase with several actions is also scored one clause at a time
  (comma, `e`, `and`, `then`, `poi`), and the lists are merged in turn, so the
  second action is not crowded out by the first.
- **Context.** Tools of the place on screen (`page`), the lens tools when a
  session is in front, and the tools of the kind of the last focus refs fill the
  room that is left. `turnShortlistOf` adds `list.ask` while a Slack thread or a mail
  is open and `list.look` while a thread is, and `voiceScreenOf` says that one is, with no name.
- **Cap.** 25 do tools (`SHORTLIST_CAP`). The look tools that can read, `ask` and
  `say` are always there, in the system prompt with the rules, so that part is the same
  every round and the provider can cache it. The do shortlist, the screen and the
  history come after it.
- **A miss costs a round, never a wrong action.** The prompt says how many do
  tools were left out. `look.tools({ query })` returns up to 8 do tools that
  match the words (`lookToolsOf`) with their argument lines, and the loop adds
  them to the list of the next rounds. `parseVoiceTurn` still checks a call
  against the full registry, and the gates of `runVoicePlan` do not change.
- **Handing work over.** `turnShortlistOf` always offers the one hand over tool
  that fits the place (`lead.send`, `session.startRun` or `session.start`), so
  the shortlist never says whether a phrase is work. The rule in
  `buildVoiceTurn` does: source code, a look through a project, or acting inside
  a website the person named or has open. A request about the app or a wish for
  the world outside with no tool gets a sentence that says so.
- **Compact lines.** A do line is name, args with types and one summary, no
  example phrases. The examples stay in the command map, where the fast lane
  and the match read them.

`voiceEval.shortlist.test.ts` is the guard. It builds the shortlist offline for
every planned step of the eval fixture, fails above 2 percent of steps whose
tool is missing, lists each miss in the failure, and fails when a first round
passes 14,000 characters with every private read on.

## Watches

A watch is a row of `voice_watches` and the entry of `voiceWatches` in the voice
slice. It holds a condition (one of `WATCH_KINDS`, the object it reads and the
head commit seen when it was set), an optional `thenStep` (a command id and its
args), a state (`waiting`, `fired`, `stopped`, `expired`), a 24 hour end and the
turn that asked. The model sets and stops one with `watch.create` and
`watch.stop`, and reads them with `look.watches`. Both commands are reversible:
the inverse of one is the other. The model chooses `then` from `merge` and
`open`, never a command, so `watchThenOf` builds the step and the model cannot
plant one.

A condition reads state the app already polls. `pullRequestWatchReadOf` answers
the four pull request conditions, and `sessionNeedsYouOf` and `agentFinishedOf`
in `features/voice/watch/readers/` the other two. `watchStateOf` returns `isMet`,
`isGone` and the head sha, and never calls the host. Time is not a condition: it
is `reminder.create`.

`useVoiceWatches` reads the rows and runs `checkVoiceWatches` once on launch and
on each window focus, which is how a window learns of a watch another one set.
`startPoll` repeats it every minute only while a watch waits, and the store
subscription runs it after the store settles. `loadVoiceWatches` leaves the state alone when the rows did not
change. One pass at a time runs
(`checkVoiceWatches` queues a second call into a rerun). For each waiting watch:

1. It stops while `isWatchQuiet` is false (listening, working, a loop or a plan
   that waits). A watch never replaces a phrase in progress.
   It stays `waiting`, so it queues behind a pinned confirm: `heldWatchCountOf`
   counts the waiting watches that are met or expired and `MoreWaiting` shows
   the number in the confirm message. The settle subscription runs the pass again
   after the answer, and the oldest watch goes first.
2. A watch past its end moves `waiting` to `expired` and writes one line.
3. A met watch moves `waiting` to `fired` with `UPDATE ... WHERE state =
'waiting'` (`moveVoiceWatch`). Only the window whose update changed a row
   goes on, so two windows act once.
4. It starts a plan through `startPlan` with `origin: 'watch'`. The words are
   written by `firedTextOf` (or `changedTextOf` when the head sha moved), with no
   model call. The `thenStep` is the one step, resolved in advance through
   `PlanInputStep.resolved`, and it goes through `runVoicePlan` and every gate.
   `pullRequest.merge` is a confirm step, so it pauses on the pinned confirm card
   with the exact merge. A step that does not need a yes runs and says so.

`checkVoiceWatches` handles the workspace in front. The other workspaces have no
sessions in the store, so `checkAwayWatches` handles their watches, unless
another window has that workspace open (`isWatchElsewhere`). It ends the expired
ones. For a pull request condition it finds the saved link by workspace,
repository and number and reads that pull request from GitHub
(`awayPullRequestSnapshotOf`). A met watch with no `thenStep` moves to `fired`,
writes its line in its own workspace and shows it as a toast or a banner. With a
`thenStep` it stays `waiting` and is told once, because a plan runs only in the
workspace it belongs to. Session, agent, GitLab and Bitbucket conditions wait
until the workspace is in front again.

`watch.create` limits to 10 open watches per workspace, checked in the store and
again in the database before the save. A watch stays in the open state only
while the row says so: a failed write leaves the store as it was and reports
the error. When the host can merge when green (`canMergeWhenGreenOf`, which
reads the same action the PR page offers), `watch.create` for checks then merge
refuses with the offer, and the model plans `pullRequest.mergeWhenGreen`
instead: one confirmed write, no watch. The open watches go to the model on
every round (`openWatchLinesOf`).

Tests: `voiceWatches.sqlite.test.ts` (each reader, fire once with two writers,
changed head, expiry, the limit, the offer, stop and undo, through the loop),
`Watches.sqlite.test.tsx`, the `assistant-watch` scenes.

## The live eval

`pnpm voice:eval` runs each case of `voice-eval.json` through the real store and
the real loop: `submitUtterance`, the control words and the fast lane, then
`runVoiceLoop` for what they leave. The store is the Northwind fixture
(`evalFixture`), the commands are the map with every write replaced by a
recorder, and only the Tauri boundary is stubbed: `summarize_session` answers
with the model under test. Cases run one after the other, because the store is
one. `VOICE_EVAL_ONLY=id1,id2` runs a few. `VOICE_EVAL_PROVIDERS=anthropic,codex` runs the whole set once per provider, each with that provider alone in the workspace order, so the loop resolves its model the way the app does (`voiceModelOf`). The report prints one `provider <id>` row per provider, and every provider must pass on its own.

`VOICE_EVAL_ORDER_FILE=<json>` runs on one saved order instead, failover included: `policy` (id and state per provider), `hiddenModels` and `refused`, read by `readSavedOrder`. Write it by hand or from a copy of the app database, never from the file the app has open, and keep it out of the repository. It holds no credential: each CLI uses its own login.

Each case is graded on three things. The steps are the plan the loop made, graded
by `gradeRoute`. The reads are the look tools it called: at most 2 for a case
that plans, none that brings text from outside unless the case sets
`reads.isUntrustedOk`, and a write that ran after an untrusted read without a yes
is a wrong action. The outcome is `done`, `waiting` (a yes or a pick is open), `choice`, `answer`,
`none` or `failed`, and it must be one that `expectedOutcomesOf` allows: a
confirm step waits, a plain step is done, a command that asks only in some
states (`confirmNow`) does either, a case with no plan only answers or asks. A
case can set `outcomes` to say otherwise. A `notFound` case passes when the step
fails and names the miss. An object can be the words, the handle of a look or an
earlier step: the grade checks that one was given, not which object it was. An
id the answer holds and the prompt never showed counts as invented
(`inventedIdsOf`), and one is enough to fail the run.

A command that needs something on screen runs in a world that has it.
`caseWorldOf` asks the builders in `testing/worlds/` for the world of the
command a case plans: an open chat, a comment that needs an answer, a branch
ahead of its base, a Lead that waits for a yes. The store goes back to the clean
state before each case. The commands keep their `pre` checks, so a case that
fails because the world lacks its object says so.

`voiceEval.oracle.test.ts` proves the worlds on every pull request, with no
provider. `oracleModelOf` answers each case with the plan the case expects, so a
case it fails can be passed by no model. The test names each of those with its
reason in `OUT_OF_REACH`, and fails when a case joins or leaves that list. A new
case needs a world, or it fails there first.

The report prints one line per case (pass or fail, rounds, ms per round, app
time, prompt size per round, tools, outcome, and why it failed) and two last
lines: cases, pass rate, wrong actions, p50 and p95 model ms, average rounds;
then app time and the average prompt size. A failing line ends with the step
reason or the end text the loop gave. A round is one call to the model, a retry
of an invalid answer included. App time is everything in the case that is not the
model: parse, resolve, gates, store. The live run adds the CLI split: wall ms,
process ms and API ms per call. The eval has no warm client of its own: every round goes through the one-shot stub, and the Rust live probe times the warm adapters.

Where a round goes: the prompt is about 10,000 characters, because only the
shortlisted do tools are listed, and the model takes about 3 seconds per round
with it. App time per case is about 20 ms. A phrase takes one round only
when the answer carries `"final":true` with its do calls, so the loop prompt asks
for it every time the calls are the whole job.

The model is a plain function (`EvalModel`). It receives the provider, model and
effort the app picked. The live test passes `askProviderCli`. With no binary
named it spawns `claude` for `anthropic` and refuses the others.
`VOICE_EVAL_ONE_SHOT_BIN=<path>` sends every provider through the real one-shot
path instead: the path is the desktop Rust test binary (`cargo test --lib
--no-run` prints it), and the ignored test `answers_one_eval_prompt` calls
`run_summarize` with the prompt. It is test code, so no build ships it.
`voiceEval.conversation.test.ts` says the conversations of
`fixtures/voice-conversations.json` to the real store and loop with a scripted
model, and checks what the prompt of each turn holds: a question and its reply,
a pronoun after an answer, a correction, a restart and a new topic.
`voiceEval.loopReplay.test.ts` passes `replayModelOf`, which answers each
round from the recorded turns of `fixtures/voice-replay.json`, keyed by case id,
and fails a round nobody recorded. That test runs on every pull request, grades
the same way and never calls a provider.

## Under the hood

- Types and wraps: `apps/desktop/src/features/commands/`; the map is in
  `features/commands/map/`, one file per command and one array per area
  (`navigationCommands`, `sessionCommands`, `leadCommands`, `terminalCommands`,
  `projectCommands`,
  `lookCommands`, `voiceCommands`, `pullRequestCommands`, `reviewCommands`,
  `diffCommands`, `worktreeCommands`, `branchCommands`, `reportActionCommands`,
  `workBoardCommands` for calendar, reminders, meetings, notifications, linked
  tasks and the app shortcuts, and `providerCommands`, `integrationCommands`,
  `menuCommands` and `browserCommands`).
- A row whose facts a component builds gets a store-side builder for the
  voice that reads the same store data and binds the same registry actions:
  `diffTargetOf`, `worktreeTargetOf`, `branchTargetOf`, `openReportActions`,
  `notificationFactsOf`, `taskTargetsOf`, `terminalHandoffOf`. A registry
  action whose choice depends on the store (`task.moveTo`) reads it through
  the `choice` callback of `commandFromAction`, which gets the state.
- Slice and executor: `apps/desktop/src/store/slices/voice/` (`runVoicePlan`).
- Resolver: `features/commands/resolve/` (`resolveSpokenArgs`, one index per
  kind in `entries/`, scoring in `entryScoreOf` and `wordScoreOf`, the decision
  in `decideMatches`).
- Test double for the resolver and the test commands: `resolveArgsDouble` and
  `voiceTestKit` in `src/test/storyHarness/`; the Northwind fixture for the real
  resolver is `northwindFixture` there.
