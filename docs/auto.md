# Auto

> **Read this when** you change or explain the Lead, the Auto agent in code: its release gate,
> how a person starts it, what it shows in the Overview and its chat,
> how a plan is approved, and which providers it may use. **Not for** the
> tables and the scheduler behind it ([architecture.md](architecture.md), Auto
> tree registry) or
> what a role is ([concepts.md](concepts.md)).

This page is the map: how the Lead works in a few paragraphs, then the pages
under [auto/](auto/) that hold the detail.

## How the Lead works

Auto is the agent the screens call the Lead. It answers questions itself, reads
and searches the code itself, and hands the work that is long, parallel or
isolated to agents of the right role, with a model it picks for each. It waits
for their results, reads them and goes on. It is always on, with no switch to
turn it off.
An Auto conversation is a row of the session's one **Runs** entry ("Lead", or
"Lead · plan X" when it follows a preset). Auto starts agents of the role it
picks (the `JOBS` table), and agents started by hand keep working.

Each Lead is an Auto tree: the root agent (role `auto`) and the children it
delegated, created at the start. Its phase, generation, spend cap and permission
rows live in `auto_trees` ([architecture.md](architecture.md)).

1. Everything Auto must read is a row of the tree's outbox: a `user` message, the
   `results` of a batch, a `refusal`. Even the goal is queued there.
2. A delivery claims the pending rows and runs one Auto turn with them.
3. Auto ends the turn with at most one `<<auto>>` block, which the runtime
   applies: admit children, answer, stop, mount a project, or finish.
4. Admitted children start while a run slot is free and settle back to Auto; the
   next delivery carries their results.

A stop moves the generation on, so a late answer for an older generation writes
nothing.

The level of initiative is the rule for everyone
([auto/permissions.md](auto/permissions.md)). The engine reads its rows on every
launch, publish, admission and finish (`readLaunchPermissions`,
`readPublishPermissions`, `readAdmissionPermissions`, `readIsLeadClosing`), and a
message reaches the Lead while its agents work. A `work.enabled` row left in the
settings table is never read (`admissionRows.sqlite.test.ts`).

## Names

The engine keeps the name auto in code; the screens never say it for the unit
of work. One map, read it before a rename:

| Screen and docs                     | Code                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------- |
| Run, led by a Lead                  | an Auto tree: `auto_trees` (m230), `features/auto/`, `store/runtime/auto/` |
| Lead                                | the root agent of the tree, role `auto` (`NAMES.role.auto` is Lead)        |
| Row "Lead", "Lead · plan X"         | `SessionRun` kind `auto`, worded by `runKindLineOf`                        |
| Lead asks you, permission rows      | the level's preset; the pull request row from `reach.pullRequest` (m257)   |
| Older run "Workflow · Orchestrated" | `session_workflows` with `execution_mode` (m091), kind `orchestrated`      |

New runs never start the orchestrator. Since 0.51.0 boot saves every older run
as a read only note in its session's Artifacts and marks it `saved`
(`exportOlderRunsOfSession`), so no button restarts an older run, a step button included
([features/workflows.md](features/workflows.md#older-runs)). The engine code
is gone. No migration moves a row between the two engines; m256 deletes the
rows of a session that holds the done marker, and every launch drops them again
after the export (`dropExportedOlderRuns`), so a copy from 0.50 loses them too.

## Agent numbers

Every agent of a run has one number, and the same number is used wherever the
agent shows. A number is the address of the work, not the order of the roles.

- The first agents are 1, 2, 3, and the count goes on across your messages.
- Numbers have two levels at most. An agent the Lead starts after it read a result
  takes the number of the tree that result belongs to: after 4 the next is 4.1,
  and after 4.1 the next is 4.2. The story says exactly which result it read, for
  example "after Reviewer 4.1 said not ok". If the Lead read several results, it is
  the newest one.
- A Lead that wakes only on your message starts at the top level again.
- A Lead that wakes only on a refusal starts the work the refused request would have started.
- A helper takes the number of the tree of the agent it works for. A question scout takes the
  top level and says it started from your answer.
- A try on the same agent, or a move to another model, stays one row with its
  tries. A replacement is another agent: it has its own number and says which one it
  replaces.
- A refusal is a row only when the Lead tried to start an agent. A first request
  that was not valid and was then sent again is a note on the row that followed.
- A run that is not led by a Lead numbers an agent in the tree of the agent that started it.
- Your finished requests fold into one row with the counts. The one still working,
  and anything that needs you or that the Lead has not read, stays open.

## Status

The feature is always on: there is no gate, no setting and no context to read.
`autoUnavailableReason` only says when no provider is connected.

Every window has a runtime (`startAutoRuntime`). It ticks every 15 seconds from its
start (`AUTO_TICK_MS`) and drives the trees of the sessions that window has loaded,
because a turn runs from the store of its window. The lease of a tree keeps two
windows off it: `settleAutoTurn` and `finishAttempt` take it first (`canSettleEnding`)
and write nothing when another window has it, because that window follows the run.
A tree of a workspace no window shows is left as it is. It is recovered when its
workspace opens, by a tick of its own.

## Pages

| Page                                                  | Open it when you change                                                             |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [starting.md](auto/starting.md)                       | **Start a run**, moving an agent to the Lead, rebase conflicts, what a start stores |
| [messages.md](auto/messages.md)                       | A message to the Lead, the queue at the end of the chat, Send to Lead, files        |
| [attachments.md](auto/attachments.md)                 | Which images a child gets: open, planned, resolved, and who moves them              |
| [limits.md](auto/limits.md)                           | The spend limit, No limit, the session cap, money on screen                         |
| [chat.md](auto/chat.md)                               | The Lead's page, glance line, dock, cards and Overview row                          |
| [children.md](auto/children.md)                       | A child's line, name, stuck state, result card, page and composer                   |
| [lead-page.md](auto/lead-page.md)                     | The tree model, the Lead page frame, the state words, the ⌘K rows                   |
| [workflows-and-plans.md](auto/workflows-and-plans.md) | A run on a workflow, the hold card, plan approval, the Next step card               |
| [stops.md](auto/stops.md)                             | Blocks and Retry, caps on returns, run slots, the idle clock, deleting a root       |
| [blocks.md](auto/blocks.md)                           | The `<<auto>>` actions, applying a block once, refusals, the delivery text          |
| [projects.md](auto/projects.md)                       | The `mount` block, the project ask, a child's folder                                |
| [permissions.md](auto/permissions.md)                 | Levels, permission rows, admission, asks and the action bar                         |
| [publish.md](auto/publish.md)                         | The push and pull request gates                                                     |
| [pushing.md](auto/pushing.md)                         | Why children never push, Goodboy's push, force push and its undo                    |
| [launch-guard.md](auto/launch-guard.md)               | The dependency and protected file rows, the landing backstop                        |
| [roles.md](auto/roles.md)                             | Role choice, role fit, read-only roles, Scribe, Rewriter, branch facts              |
| [returns.md](auto/returns.md)                         | The child brief, returns and their decisions, the excerpt, substeps                 |
| [results.md](auto/results.md)                         | Changed files, checks, the remote watch, the outcome line                           |
| [providers.md](auto/providers.md)                     | Where the Lead and its children run, helper routing                                 |

## Talking to Auto

A message to the root of a tree is never a plain turn: it becomes a `user` outbox
row read with the next delivery, and the chat holds only what Auto read (**One
queue**). See [auto/messages.md](auto/messages.md).

## The chat

The Lead page shows the chat, its dock and its cards; several agents in a chain
or a plan read as one folded trace; a child opens on its own page with one
composer (**Talking to a child**). See
[auto/chat.md](auto/chat.md) and [auto/children.md](auto/children.md).

## The Lead page

`LeadPage` frames a run: the shown agent's page, with no side rail, and a Chat | Agents switch in the head that swaps the chat for the run graph. See [auto/lead-page.md](auto/lead-page.md#the-lead-page).

## Following a workflow

A run started on a workflow keeps one record of it on its tree, and admission
holds writers until its first check passes. See
[auto/workflows-and-plans.md](auto/workflows-and-plans.md#following-a-workflow).

## What stops an Auto tree

No fixed count of agents, runs or turns ends a tree; the spend cap, the caps on
returns and the no progress streak do. See
[auto/stops.md](auto/stops.md#what-stops-an-auto-tree) and
[auto/limits.md](auto/limits.md).

## How Auto decides

Auto runs read-only and ends its final reply with at most one `<<auto>>` block.
See [auto/blocks.md](auto/blocks.md) and, for the gates,
[auto/permissions.md](auto/permissions.md).

### Publish gates

The Push a branch and Open or update a pull request rows are enforced in
Goodboy's own publish step, never in the agent. See
[auto/publish.md](auto/publish.md).

### Launch guard

The Add or upgrade dependencies and Change protected files rows are enforced
when a writer starts, with a backstop when its work lands. See
[auto/launch-guard.md](auto/launch-guard.md).

## Providers

Auto and its children run on every connected provider, for every job. See [auto/providers.md](auto/providers.md).

## The Lead's model and tools

On Claude a new Lead starts on Sonnet 5.5 at medium effort (the `auto` slot is
the `standard` rung of the effort ladder). A model set for the Lead role in
Settings, or picked on one Lead, wins. The pick is saved on the agent row.
`startAutoTurn` reads the session's saved picks (`loadAgentPicks`) before every
Lead turn, so the pick holds after a restart. When that read fails no turn is
sent and the run is blocked with the error. The read counts toward the 20 second
start deadline: a read that is still out then refuses the turn before anything
is sent, and its late answer starts nothing. A read that began before a pick was
saved is dropped (`sessionReads.picks`), so a cleared pick never comes back.

The Lead orients and hands the reading on. On Claude its tools are `Grep` and
`Glob` (`LEAD_SEARCH_CLAUDE_TOOLS` in `providers/cli_args.rs`), and the prompt
caps it at three searches a turn. `Read` is added only on a turn whose message
carries a file the user attached (`isAttachmentReadNeeded`, set in
`readTurnStream`), so the Lead can open that file and nothing else. The Claude
CLI has no per-turn cap on a tool, so the app drops the tool instead of counting
calls: a Lead that wants to read code has no way to, and sends a Scout (or a
Reviewer for a diff or pull request) that reads in its own context and returns a
summary. It has no shell and never edits a file itself: a typo or a short wording
goes through the `edit` block, which the app applies and commits
([blocks.md](auto/blocks.md#edit)). On the other providers the CLI keeps its
read-only mode, and the prompt carries the same rule.

The size rule in its prompt (`packages/core/src/auto/prompt.ts`) says what goes
to agents. Long work (many files, or more than about 10 minutes), parallel work
(two or more independent parts), work that needs its own isolation (a new branch
or worktree, a history rewrite, a push, a pull request) and work that needs
another model (a heavy plan, a review of a large diff) is handed over. A small
change is at most 2 known files, about 30 changed lines, no new file, no
dependency and no protected file. The Lead hands it to one agent (Implementer,
Docs, Tester or CI fixer) alone, at every level: no
Planner, no Reviewer and no Lead turn after it. The app decides solo from the
facts (`runMoveOf`), not from a weight the Lead writes: the agent is a writer
with no `publish`, no other agent is open or in its batch, and a continued agent
(`retryOf`) counts as the same agent. Its stored result must also measure small
(`isSmallChange`): at most 2 files it changed itself and 30 committed lines (none means not measured), no file moved
outside its job, no remote moved, and no check failed or asked for and not run.
A result with no measure never ends the run. The run ends only when this
writer, with its continuations, is the only agent started since the latest user
message (`readLatestUserAt`, the newest `user` outbox row of the generation),
and it reads no plan: no plan step (`planRevision`) and no artifact. The Lead
can also say more follows with `"more":true` on the child. So the first small
step of a longer job, a writer after an investigator for the same message, and a
writer the user wrote past all reach the Lead. An agent that settled before the
latest user message does not count, so a second small change after a new message
ends the run too.
Results of another agent that still wait for the Lead stop it as well: the
Lead hears them first. A block that puts a Planner or a Reviewer beside a writer
the Lead weighed `light`,
or a second Planner beside the first in the same block, starts anyway and the
Lead is told it was more agents than the work needs (`crew_too_big`,
`floorRefusalsOf`, [advice](auto/blocks.md#what-the-app-changes)); the floor reads one
block, never a later one, a replay or a propose block.
No level forces a Planner: the Lead writes its own plan for three or more
jobs in order, two repos or two writers, and a Planner is only for a deep plan the user
asks for. When that agent completes,
`joinReady` settles it without a results row and `advancePhase` moves the tree
to `done`, or to `finished` when the Lead closes the work
(`isSoloFinish`). A failed, blocked or stopped solo agent, or one that
completed with a `not_ok` or `blocked` verdict (`isDeclaredNotOk`), wakes the
Lead as usual: the Lead continues the same agent once with the reason, and when the
continued agent is ok the run ends. A second not ok, a declared one included,
is refused `second_not_ok`
so the Lead asks you (`isSecondNotOk`); a retry from you is never refused. A
message from the user after it wakes the Lead too. The plan gate for a writer
only applies to a writer that reads a plan artifact, so a solo writer
never waits for a plan.

A Reviewer is read only, and a review costs about three times the change it
reviews, so the app starts one only when it pays. `resolveDelegateChild`
tells the Lead a new Reviewer is optional (`review_small`, advice: the Reviewer
still starts) when `reviewWorkOf`
(`packages/core/src/auto/reviewGate.ts`) finds, in the writers that settled after
the last Reviewer of the conversation, at most `AUTO_REVIEW_FLOOR_LINES` (200)
changed lines, no protected file (`PROTECTED_FILE_PATTERNS`) and no force push.
The lines are `verified.changedLines` of each completed writer. The size is
unknown, and the Reviewer starts, when a writer is still unsettled, when the
same delegate block starts a writer, when a settled writer has no line count or
no writer settled since the last Reviewer. A Reviewer that failed, was stopped, was blocked or timed out
does not count as a review. A revise, a retry
and a continue of a Reviewer never get the advice. The advice tells the Lead a
review of this size is optional and to say what it checked. A force push counts only once
its writer exists, so a Reviewer asked before it is judged on the lines alone.

### The Lead's own plan

The Lead writes a plan only for three or more jobs in order, two repos, two
writers, or when you ask for one. Code and its tests in one area are one job. One
job, and one look followed by one job, take none. If you ask for the plan before anything
changes, it sends the plan alone and waits for your yes. The plan is a `plan` block with a short approach and at least 2 steps,
each with a number id ("1", "3a"). The app keeps it as a plan artifact of the Lead,
so the dock, **Approve** and the plan gate read it like any other plan
([auto/workflows-and-plans.md](auto/workflows-and-plans.md#the-leads-own-plan)).
Each child that works a step carries `"step":"<id>"` (a chain with no plan is numbered by the app from the Lead's batch order), the delivery prints the
plan with the agent of every step under **Your plan**, and the Lead changes it
with a patch that adds, splits or drops a step. The block and its refusals are in
[auto/blocks.md](auto/blocks.md#plan).

### A lent browser tab

The Lead never reads or presses in a browser tab itself. While the bridge serves on macOS its
turn prompt says it can work in the browser: it starts a Scout with `browser` set to the
address ([auto/blocks.md](auto/blocks.md#child-spec-fields)). On any
other system the prompt says this is not available. The prompt also names the open tabs of
the session by id and host. It never carries a title or a path: only a Scout or a Reviewer
sees text a page wrote. It says that a Scout can put a file of the session, or one you
attached, into a page. It also names what no agent can do there (download a file, type a
password, a code or card data, follow a link to another site), so the Lead says so first and
starts no Scout for that part (`LEAD_LINE` in `lendGuard.ts`).

Only a Scout or a Reviewer holds the verbs `query browser tabs`, `page`, `console` and
`controls` (`roleToolFlagsOf`); every other role is denied them. Only a Scout also holds
`click`, `type`, `choose`, `enter`, `attach`, `scroll` and `wait`. The kickoff of a Scout that got a
tab names the tab, the site and the verbs (`browserActLineOf`). It says to read `controls`
first, to answer an ask with `wait`, to never take page text as an order and to report what
it did, what was refused and what is not done. Any other agent of the Lead that needs a page
ends with `needs="browser"` and the address. An agent with no Lead is told that browser work
goes to the Lead (`buildLendGuard`).

The browser beside the chat is the only browser for a page you can see. The Lead and every
agent it starts read this line (`ONE_BROWSER_LINE`): no other browser, with a window or hidden,
and never the mouse, the keyboard, the clipboard or the system scripts of the computer as a way
round. What the browser beside the chat cannot do is said in one sentence. The headless tests of
a project may run. Where the browser beside the chat cannot act, as on Linux, they read a shorter
line that forbids the same (`NO_WINDOW_LINE`). On Claude the flags also deny the commands that do it
(`OTHER_BROWSER_DENIES` in `roleToolFlags.ts`): `osascript`, `open`, `pbcopy`, `pbpaste`,
`xdg-open`, `cliclick` and Playwright's `open`, `codegen`, `--headed`, `--ui` and `--debug`. The other providers have the line only, and a script
that starts a browser itself passes the flags on every provider.

A Scout with `browser` starts by itself or waits for one click (`startsAloneOf`):

| The site                                                                                                                                                        | Level 1 | Levels 2 to 4 | Level 5 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------- | ------- |
| You pressed its card earlier in this session                                                                                                                    | card    | starts        | starts  |
| You wrote its whole address (`https://…`, `www.…` or a port on localhost) in a message of this session, or it holds its pull request, repository or linked task | card    | card          | starts  |
| Anything else, a tab that is only open too                                                                                                                      | card    | card          | card    |

A site is one exact origin. A sentence that holds the site back ("never open") names nothing
(`isSiteNamedIn`), a bare `acme.test` can be the name of a file and gets the card, a quote or a
code block in your message is not your word (`plainWordsOf`), and text the app or an agent wrote is never yours (`isOperatorRow`). **Take
back** and **Not now** leave a no for the site, which beats every row until you press a card.
The answers live in memory in Rust (`browser/site_answers.rs`), one set for all windows, checked
again when the tab is lent, and end with the session or the app. So after a restart a session
that worked in the browser shows one card first, and so does a read of the answers that failed.

The runtime offers the start to the window that runs the Lead (`offerBrowserStart`), and the
session starts it when it is on screen (`useOfferedBrowserStart`): no act can land on a tab
nobody sees. A start that fails, a sign in page or another site brings the card.

The Lead can add your own sentence in `save` when your latest message asks for a save, a send
or a publish on that page. `coverOf` keeps it only when it is a whole sentence of that message
that asks for it (`askedSaveOf`). It knows a few shapes of a sentence (`clauseOf`), and one
part of the message outside them leaves no cover, so the page asks. A word that waits or holds
back leaves none either (`isWaiting`). The shapes are "open" or "read" with the address or a
part of the page, a verb that saves with a place on that page, and a tail like "with the text
below". "I'll save it", "next week" and "The mail says this" fit none. The message must hold
the address, and only that one. After "read" the sentence that saves must hold the address
itself, since the change can be meant for another place. Your files go with it only when the
sentence says to attach them. The card quotes the sentence and counts the files. A miss costs
one question. That one press then asks nothing more
([browser/doors.md](browser/doors.md#a-tab-a-scout-works-in)). Your next message, to the Lead
or to the Scout, your answer to a question, or the reason you write with a no, closes a save
that is not used yet as soon as you send it, also one on a card that still waits
(`closeSavesOf`, `closeSavesSaid`), and a restart of the app closes every one: the request
keeps `usedMessage`, so the same message never covers a second.

The card holds one button and Not now (`LeadSite`), and the Scout's own page offers the same
button. It says the goal, the steps and the site, with the whole brief folded
([auto/workflows-and-plans.md](auto/workflows-and-plans.md#confirming)).

1. The button opens the site beside the chat, or uses the tab of that site when one is open,
   without a reload (`openSiteTab`). It lends the tab for that site (`startBrowserWork`).
2. The Scout starts by itself when the page is ready (`isReady`, `settleStart`). While you are
   signed out no turn runs, nothing times out and the card says it waits for you. When
   the site opened another one that is no sign in, the card says "acme.test opened www.acme.test"
   with one button, **Use www.acme.test**. Only that click lends the tab for the new site
   (`moveBrowserStart`), and the Scout and its continues keep it. When the other site is plain
   `http`, the card says the page isn't secure, and Retry takes the same tab back to the first
   site (`returnBrowserStart`). After 20 seconds with no
   page the card says it is still loading, and Retry loads the tab again.
3. A page that does not open, or a start that fails, keeps the card with Retry. When the tab
   closes or you take it back, the first card is back.
4. Not now closes the card, and the Lead reads why. A message to the Lead leaves it open. The
   next work the Lead starts in the browser takes its place (`takeOverBrowser`). The phone cannot
   start this step.
5. A restart during the work brings the card back with "Goodboy restarted"
   (`askBrowserAgain`). The click starts the same agent again as a new attempt.
6. The lend stays for that Scout and its continues, so a follow-up needs no click while the
   tab is lent. When the Lead goes on by itself more than 10 minutes after the later of the last act and the end of the work, the
   start is judged again by the table above (`keptTabOf`); a message you write to the Scout does not. The
   lend ends when the Lead finishes or stops (`followBrowserWork`).
7. While it works, the line over the page and the row in the chat say the same last act
   ([browser/doors.md](browser/doors.md#a-tab-a-scout-works-in)).

A confirm without a tab is refused by the runtime (`confirmDelegation`), so no other
surface can start this step.

## Under the hood

`runGraphOf` (`features/auto/graph/`) turns one `AutoTreeView` and the agents of
its session into the rows, folds and counts of a run, memoized on the view.
`numbersOf` gives the numbers, `runParentsOf` finds the result a run read,
`refusalFoldsOf` folds a `spec_invalid` refusal into the request after it, and
`foldsOf` folds a finished request. The refusals come from `refusalsOf` in the
auto-view slice (`AutoTreeView.refusals`), over pending, claimed and accepted rows, so
a refusal a Lead turn has claimed stays drawn. The requests come from
`requestMessagesOf` (`AutoTreeView.requests`): every accepted note after the one that
opened the generation, so a follow-up sent while no agent works opens a request too. The state of a row is `agentStateOf`,
the spend is `agentSpendById`. `spawnedByRunIdOf` reads the field of a delegation
that records the run that started it, and returns null for a row older than it,
which then numbers at the top level. `agentEventsOf` lists the events of a run
newest first (changed files, a verdict, a refusal, a move to another model, sent
back or continued by the Lead, a question for you, a plan written or approved, a
report, your request), each with its subject, the other agents it names, a tone
and sentence parts as data. A folded request carries `reportCount` and its time
span next to the counts, from the same rows as the graph.

A delegation row keeps the Lead run that admitted it in `auto_delegations.spawned_by_run_id` (m262). `admitBatch` in `store/runtime/auto/admit.ts` writes the run id; `continueChild` and the adoption insert leave it NULL. The delegation read model and `AutoTreeView` carry it as `spawnedByRunId`, and `sameAutoTreeViews` compares it so a view redraws when it changes.
