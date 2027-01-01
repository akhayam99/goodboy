# The tools of the voice model

> **Read this when** you add or change a tool the voice model may call, its
> prompt line, its handles, or which tools a round is offered. **Not for** what
> a read of outside text or of private text may do, see
> [outside-reads.md](outside-reads.md), or the rounds themselves, see
> [loop.md](loop.md).

## The registry

The voice model runs a short loop of tool calls, four rounds and eight calls at
most (`VOICE_LOOP_LIMITS`). The registry in `packages/core/src/voice/tools/`
lists what it may call. One entry has a dot case `name`, a one-line
`description`, an `args` schema in the shape of `VoiceCatalogArg`, an `access`
and `isUntrusted`. `toolLinesOf` turns the registry into the prompt lines, one
section per access and one more for the looks that give untrusted text, and a
snapshot test keeps them stable.

A look with `isClosed` cannot read now: `closedLooksOf` gives the first tool of
a private read that is off or not connected one short line with no args, and
leaves its other tools out. The model can still call that one, so the gate asks
for the yes or the read says why. A connection that was not read yet counts as
connected.

- **`look`** reads. It never changes anything.
- **`do`** changes something. Every command of the map that is not a control
  becomes one do tool, named by its command id, through `commandToolsOf` in
  `features/voice/tools/`. Its args come from `voiceCatalogOf`, so the model
  sees the same arg names as in the catalog. A do tool runs through
  `runVoicePlan` and its gates, never around them.
- **`ask`** puts one question with two or three choices to the developer.
  **`say`** gives the final sentence and may point at an object. Both are
  declared here. The loop handles them.
- **`isUntrusted`** marks a read of text that came from outside: a check log, a
  terminal, a transcript, a page, a diff (`look.checkLog`, `look.terminal`,
  `look.transcript`, `look.page`, `look.diff`, `look.tasks`, `look.task`,
  `look.mails`, `look.mail`, `look.meetings`, `look.report`, `look.said`,
  `look.threads`, `look.thread`). After one of them, the loop asks for a yes
  before every write. The one exception is `canRunAfterOutsideText`, set on the
  theme, the glass look and the zoom commands only.
  `commandMap.confirmGate.test.ts` lists them. After a mail, a meeting, a task
  or a Slack thread (`PlanRun.isReadOfOthers`) they ask too.
- **`hasOutsideTitle`** marks a read that found a title somebody else may have
  written: `look.pullRequest`, `look.session` and `look.calendar` when they
  return a pull request, a task or an event. Those titles and the place of an
  event come back fenced, and the phrase counts as one that read text from
  outside.

## The state readers

The look tools are pure readers of the store snapshot they are given, one file
each in `features/voice/tools/look/`.

Before a look that needs a fresh fact, `warmLooks` reads it once, bounded in
time: the terminal facts for `look.terminal` and `look.terminals`, the base
divergence for `look.projects` when the last check is older than a minute
(`loadRepoFacts`), and the guide index for `look.guide` (`loadGuideIndex`, a
lazy chunk). `look.workflows` loads the saved workflows and `look.storage` a
measure older than ten minutes. `warmNamedLook` loads what a handle names: the
page of a pull request, the chat of an agent, the changes of a session.

`look.guide` is the only source for a question on how the app works: the guide
chapters and the body of the feature pages, never their contributor part. Its
handle has the kind `guide`, which `say` shows as a row that opens the chapter
and which never joins the focus. A guide that did not load fails the look with
"The guide can't be read right now", never with "the guide has nothing"
(`runLookTool`).

A fact nobody could read comes back as `unknown` or `null`, never as no or zero.

They reuse the answer builders (`pullRequestReadOf`, `boardLanesOf`,
`needsYouOf`, `spendOf`, `workLinksOf`) so a number is computed once. A row of
`lookSessions` carries the pull request with its checks and whether the Lead
works or has finished, so "the session with the failing checks" takes one look.
A list holds at most 12 rows. A store with nothing in it reads as an empty list,
never as an error. The screen reader gets the focused field kind from its
caller, and the settings reader gets the theme from its caller, because neither
lives in the store. The settings reader also lists every entry of
`VOICE_SETTINGS`, the registry `setting.set` writes, so the model sees the
current value of each setting it can change from one source.

Names that say what a thing is, such as mail or Slack, never count as part of
its name (`NOUN_KINDS`), so "the mail of Dana" finds Dana.

`searchGuide` ranks the guide and `look.guide` gives three sections. A new page
in `docs/features` needs its chapter in `FEATURE_CHAPTERS`, and a test fails
without it.

## Handles

A look result holds named fields, words and handles. It never holds an id. An
object is named by a **handle** (`s1` for a session, `pr1` for a pull request,
`a1` for an agent, `t1` for a tracker record), kept in a handle table made once
per phrase (`createHandleTable`, `handleTableOf`). The same object gets the same
handle for the whole phrase. A do tool takes `{ "handle": "s1" }` for an object
arg, next to `{ "spoken": ... }` and `{ "from": ... }`. The resolver maps it
through `ResolveRequest.handles` to the id or pull request ref the table holds,
and fails the step on a handle that is unknown, of another kind than the arg, or
given to a text arg. `parseVoiceTurn` still rejects anything that looks like an
id (`looksLikeId`), and a handle must match the short handle shape.

## How a round picks its tools

The full do list is every command of the map, about 65,000 characters, so a
round sends a shortlist. `turnShortlistOf` builds it once before round 1,
through `shortlistOf` in `features/voice/shortlist/`, and the loop keeps it for
the whole phrase.

- **Match.** The words of the phrase are cut to 5 letters (`wordsOf`) and scored
  against an index of every command (`commandIndexOf`): the id, `verb`,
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
  room that is left. `turnShortlistOf` adds `list.ask` while a Slack thread or a
  mail is open and `list.look` while a thread is, and `voiceScreenOf` says that
  one is, with no name.
- **Cap.** 25 do tools (`SHORTLIST_CAP`). The look tools that can read, `ask`
  and `say` are always there, in the system prompt with the rules, so that part
  is the same every round and the provider can cache it. The do shortlist, the
  screen and the history come after it.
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
  example phrases. The examples stay in the command map, where the fast lane and
  the match read them.

`voiceEval.shortlist.test.ts` is the guard. It builds the shortlist offline for
every planned step of the eval fixture, fails above 2 percent of steps whose
tool is missing, lists each miss in the failure, and fails when a first round
passes 14,000 characters with every private read on.
