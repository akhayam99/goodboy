# Lead children on screen

> **Read this when** you change how an agent the Lead started shows: its line
> in the Lead chat, its name, why it stopped, its result card, its own page, or
> a message typed to it. **Not for** the Lead's own page and dock
> ([chat.md](chat.md)), the tree model
> ([lead-page.md](lead-page.md)) or what a result holds
> ([results.md](results.md)).

## Delegation lines

Each delegation is a line in the conversation (`AutoDelegationLines`). Lines
read the delegation, attempt and agent rows, never the message text, so a
reload draws the same lines. One Lead turn is one list, and a turn ends at your
next message. An agent shows once, in its latest state (`turnAgentsOf`).

- A settled line is bare: role chip, the task Auto gave and **Open**.
- A line in flight (`AgentRow`) adds the state word in its meaning's colour
  (`AUTO_STATE_TONE`) and the active work time.
- A revision reads "revising v2", then "v2 ready".
- A child that waits for an OK carries the **Next step** card
  ([workflows-and-plans.md](workflows-and-plans.md#confirming)).

The whole line opens the child (`useAutoTreeActions` `openChild`). Its right
click menu holds **Stop**, which names the child; a failed stop leaves the line
working with a notice. The work time is `DelegationClock`, the same number as
Working now and the Agents row, so a resumed child keeps its earlier work.

## Names

`autoChildLabelsOf` is the one name function: the chat line, the delegation
line, the result card and the delivery text Auto reads all use it. The number a
person reads beside a role is a second thing, the graph address
(`agentAddressOf`, see [lead-page.md](./lead-page.md)). It never goes into the
delivery text: Auto keeps reading "Implementer 2" as the second implementer.
The delegation line adds the number to its role word, and the title of the agent
page starts with it, so the page is named like its card ("Implementer 5 · Cap the
retry", `agentPageTitleOf`). The `⋯` menu of that page opens with **Show in graph**
and **Show in Lead chat** (`leadLinksOf`; `openLeadTurn` scrolls the chat to the Lead
turn that started the agent through `data-lead-runs`). A child the graph no longer
holds has neither row. Who started the agent is in its story in the graph.

1. Auto may give a child a `title` of at most eight words
   (`DelegateChildSpec.title`, cut to `DELEGATE_TITLE_WORDS`, stored as
   `request.title`). It joins the request hash only when set, and a retry keeps
   the title of the work it repeats.
2. Without one, the first sentence of `request.task`, heading lines skipped, cut
   at a word end near 60 characters (`taskTitleOf`).
3. An old row with neither gets the role noun, numbered by start order when a
   role has two or more (**Reviewer 1**, **Reviewer 2**; adopted agents left
   out of the numbers).

The role shows as its glyph, with the noun in its tooltip and accessible name.

## Stuck children

A stuck child is a Next card headed by its branch and pull request ("Lead needs
you" only when the branch is unknown; `actionCardsOf`). Its sentence names the
role, never the quoted ask, with one verb per child state (`The scout never
started.`; `autoStuckKindOf`, `autoStuckVerbOf`), then the sentence of its
reason code (`delegationReasonTextOf`), never the child's own words. Its verb is
**Retry**, accessible name `Retry "<name>"`. While a child is stuck and Auto is
live, the board row of its branch shows it as stuck (`AutoGroup.isStuck`).

The second line of a stuck child on the rail and in the Running card
(`delegationSentenceOf`) is a returned child's own summary
(`delegation.result.declared.summary`), else the reason code's sentence, else
nothing. Never a code like `declared_blocked`. A done child shows the result it
declared, then the summary Auto accepted, never the working `outputSummary`
(`autoGroupOf`).

### Not stuck

- **Returned.** A child that returned to Auto has no card
  ([stops.md](stops.md#a-child-that-returned)).
- **Stopped.** A delegation that settled `stopped` (you or Auto stopped it, or
  you declined it, reason `declined`) is state `stopped`, which
  `autoStuckKindOf` does not count. It reads **Stopped** on the rail.
- **Replaced.** A settled child that did not complete is state `retried` when a
  later delegation takes the same role on the same branch (`target.mountId`),
  with or without `retryOf`.
- **Gone.** A child whose agent row is deleted (`deleted_at`) or moved to another
  session is left out of the tree read, with the failed attempts that a retry or
  a later same-role, same-branch delegation replaced (`listGoneAutoChildIds`,
  `presentDelegationsOf`). Their agents go into `hiddenChildIds`, so an earlier
  attempt still in the session does not come back as a linked child.

Every reader of `autoTreeViews` (Next, the Running and Done cards, the rail, the
counts) sees the same list. A child accepted and not started yet (no agent row)
stays. **Retry** after the child left reloads the trees, sends nothing and says
"This agent is no longer in this session. It was deleted or moved."
(`useActionCardActions`).

## What the agents reported

One result has one place: its row on the turn card (`AutoDelegationLines`,
`AgentRow`), the same row the trace draws. The row reads one line, taken by
`agentRowFactOf` from the envelope the child sent back (`declared.envelope`:
verdict, said, needs, notes), read by `storedEnvelopeOf` and worded by
`verdictWordOf`, the same two the Lead's report uses: what it said when it is
done, the reason when it failed, stopped or needs you, else its name. In a
workflow the step number leads the row (`stepLabel`). A red check run turns an
`ok` into `not ok`. The row has no Transcript or Changes button: **Open in
Changes** is in the agent's menu, and the agent's page shows everything the
agent did.

A result with no stored envelope keeps the row it always had: the state word and
the outcome line `delegationResultOf` computes. The whole row opens the child.
Under it sit the artifacts the child delivered (`delegationArtifactsOf`,
`AutoArtifactRow`), none while a plan waits for approval, because its ask is on
the line.

There is no second card for the same result and no row for the text Auto built
for its own agent: the `auto_delivery` item still marks the start of a turn but
draws nothing. The prose of a child is read on its own page.

An accepted `results` row keeps the root run that read it
(`accepted_run_id`), read as `deliveredResults`, which also feeds the agent
groups (`autoGroupOf`) and the artifact rows.

The Lead's own line under a card is plain text at the card's left edge: no
outcome heading and no **Show more** on a short line (`LeadVoiceContext`,
`AssistantText`). The card, its title row, its replies and that line share one
left edge, the row's own padding.

## The child page

Every door (a tree row, a delegation line, the Overview, a notification, Search
or run) lands on one page with one box (`useAutoChildChat`, `AgentDetailPane`);
a saved window that held a removed panel opens it too (`withoutRemovedPages`).
The head is the one page head of every session page (`SessionPageHead`): the
back button, which names the Lead or the agent that started it on a cold open, on its own row, then the
title on one line and the `⋯` menu. One quiet line of text sits under it
(`AgentPageHead`, `SessionHeadMeta`): the state dot and word (`AgentHeadState`), the
clock while a turn runs, the model on its provider and the branch, or the session when
the agent has no branch. The model and the provider come from `agentRoutingOf`, or before
the first turn is recorded from `nextTurnRoutingOf`, the function the message box uses
(`useHeadRouting`), and the model reads as the picker names it (`modelLabel`). An item an agent does not carry
leaves no separator. Which fact goes first in a narrow pane is in
[chat.md](chat.md#the-page). Top to bottom:

1. `AutoChildBrief`, only for what the head does not say. A task that is the title or its
   start is not drawn (`isTaskInTitleOf`), nor a model line that names the model of the
   head, and with nothing left there is no block. Else a **Task** of two lines that opens with **More**, "Done
   when" inside the open text, one line **N files given** that opens the list,
   the model and provider (no dollar amount: a child holds no money) and a note
   when the app changed the model ([Why an agent exists](#why-an-agent-exists)).
2. The conversation.
3. `DelegationResult`, once at the end: the outcome line (a red check replaces
   the child's sentence), chips for files, checks, each failing check, **Retry
   checks**, open questions (four, then **+N**), and a closed **Earlier in this
   reply** with the summary, only when the agent closed without a reply of its
   own and open only when red (`splitArtifactText` drops artifact blocks). An
   agent never pushes, so the push state is a row on the Lead, never here.
4. The tail (`autoChildLive`): **Queued** only while Auto has accepted it and
   not started it, the live line with **Stop agent**,
   **Waiting for your OK** with **Confirm** and **Decline**, **Asked a
   question**, **Failed: <sentence>**, or **Back to the Lead** for a child that
   came back.

A failed child's tail has no recovery: the end of the chat owns **Retry** through Auto
(`AutoChildEnd`, `ConversationTail/useAutoChildRecovery`,
`continueStoppedAgent`). A stopped child has no tail line: the
**Continue** at the end of the chat asks Auto to continue it, naming its delegation so Auto sends
`retryOf` on the same agent in its worktree, never a plain turn ([turns/recovery.md](../turns/recovery.md#an-auto-child-never-gets-a-plain-turn)). The end line sits at the
delegation's `settledAt`, so a later plain turn reads below an older Failed.

## Why an agent exists

`AutoChildBrief` (`apps/desktop/src/features/auto/child/AutoChildBrief/index.tsx`,
inserted by `useAutoChildChat`) tops the transcript with up to four lines, all from the
stored delegation through `delegationCardOf`: the task (`task`, and Done when
from `doneWhen`), the model line with its step word, what it was given, and
**Candidates it weighed**, a fold closed by default and the one place for
routing detail (`RoutingWhy`). The state and the result sit at the end of the
delegated run, above any message sent after it, whenever the join lands
(`AutoChildEnd`, `childEndSlotOf`). The Lead's own reasons for the role or the model, the
stored notes, a delegation id, the number of attempts and the raw delivery
never show. It is a pure function of that agent's rows, so a late result for
another agent does not repaint it. The brief is the first message, whole, and
there is no side panel for the record.

### Given

Given (`AutoChildGiven`) lists the launch snapshot as given to the agent, never
as read by it: one line per image and artifact (with its version). A note or
the run guidance stored in a snapshot is dropped when the snapshot is read
(`launchSnapshotOf`), so an agent started before this still shows only what it
was given.

- `startAttempt` writes `auto_attempts.launch_snapshot` once, in the
  transaction that inserts the attempt. A snapshot that cannot be written fails
  the start, so no half-started attempt exists.
- `launchSnapshotFor` (`store/runtime/auto/launchSnapshot/`) builds it from the
  user notes up to the delegation and the images the child gets
  ([attachments.md](attachments.md)), the brief's artifacts and
  versions (`inputArtifacts`, the revise target), its run guidance
  (`kickoffGuidanceOf`) and the routing.
- Nothing rewrites it. A retry is a new delegation with its own snapshot; a
  resume after a question writes none.
- `childGivenOf` (`features/auto/child/childGivenOf.ts`) reads the latest
  delegation's snapshot (`launchSnapshots` in the view, `launchSnapshotOf`). An
  empty one draws no Given line. A null one is a state, not an error: no Given
  line, nothing recomputed, and the brief's images show as chips instead.
- The Given list shows its first five lines and the brief chips their first four images, then `+N`.

## Talking to a child

The child page has one composer, "Message Implementer". A message to a child of a
live tree is an attempt of its delegation, never a plain turn
(`routeAutoChildTurn`, from `sendTurn`, through the child turn port to the main
window's `continueChild`).

- **Ended child.** A continue of its newest delegation starts at once: same
  agent, role, worktree and routed model, the words as **New instructions**,
  outside Auto's turn (`autoContinueTreeStatement` holds the open, time and money
  caps). It settles to Auto like any attempt and shows in Auto's next delivery,
  so Auto may answer before the child does.
- **Working child.** The message waits in the agent queue (`agentQueue`, a DB row
  every window reads) and runs as that continue when the turn ends. A send that
  reaches it working (`isBusy`) is not refused: `routeAutoChildTurn` answers
  `isChildBusy` and `deliverQueuedTurn` puts the message back as a plain queued
  row in the order it was written, with no toast. It shows in the tray, you can
  remove it before it goes, and it survives a restart like any queued send. The
  `deliveryId` rides the port, so a replay never runs twice. A child that is idle
  but whose last step is not settled yet is held the same way. The next turn
  change drains it, and `scheduleRedrain` always follows a requeue: at once when
  the child is idle (the child can end while the reply is pending, and its own
  drain skips a `sending` row), then up to two more times 3 seconds apart. A
  requeue keeps the row's place, so messages that share a millisecond keep their
  order. A message from the phone (`sendToAgent`) to a busy child is queued the
  same way.
- **Permission answer.** Allow, Always allow, Deny with a reason and Never allow
  are not new messages: they are what the blocked child waits for
  (`isPermissionAnswer`). When the child is still finishing its turn,
  `routeAutoChildTurn` waits for that turn to settle (`waitTurnSettledFor`, which
  only sees turns of its own window) and asks the port again once with `isBusy`
  false, so the main window's `continueChild` waits for the delegation to settle
  in the database. The answer lands without a toast, from any window. If the child is
  still busy after that, the ask stays and one error says so, and the same
  button works again.
- **Old tree.** A child of a finished, stopped or detached tree, or an older
  generation, keeps the plain confined turn, files included: `routeAutoChildTurn`
  passes `hasFiles`, and `continueChild` refuses files only after that plain
  answer.

Auto's continue passes the admission's artifact checks (`admissionChildRefusals`,
`inputArtifactStatementsOf`) and waits as `awaiting_confirm` when its role's
start row is Ask or on a forced confirm (`admissionStateOf`). The person's
message goes on whatever the plan's state, refused only when an input artifact
was discarded. Auto's own `message` uses the same queue with an `auto-message:`
id (delegation, Auto's run, position), and saved text replays (`messageChild`).

- A queued Auto message never takes the plain turn: when `continueChild` answers
  plain, or its delegation was stopped or timed out, `routeAutoChildTurn` drops
  it, so stale Auto text never runs as the person's.
- Any stop (yours or Auto's) drops the agent's queued Auto messages; the
  person's stay. The chat keeps the person's words where they were written.
- Questions wait for Auto's answer, artifact rewrites go through Auto, and files
  are refused, each with a sentence.
- A continue whose worktree was removed brings that mount back first
  (`pickChildMount` asks the `attachMount` port, so the retained path or the local branch comes
  back as it was). When it cannot, the refusal names the folder and the cause, and the notice
  offers **Restore <project>** (`routeAutoChildTurn`), which attaches the mount again. The queued
  message stays and **Retry** works once the folder is back. New work the Lead starts never
  recreates a removed folder.

`ChatView` hands its `agentId` to `ChatInput`, which keys draft, queue,
attachments, routing and send by it and remounts per agent. The store's selected
agent never decides the target.

### Every turn keeps its role and route

Whoever starts a child's turn, `routeTurn` reads its newest stored delegation
(`resolveChildTurn`, `getLatestAutoDelegationOfChild`) before each spawn, never
the window's tree view, and keeps that role and route through retries
(`recoverTurnFailure`, keeping `onSettled`). An adopted agent counts while its
adoption row stands and runs normally once a detach deleted it.

`claimTurnAdmission` in `startTurnRun` claims it in one transaction before the
agent runs: the newest delegation must still be the one read, and the agent is
set running on the turn's run id. An adoption or detach from another window lands
first and refuses the turn, or comes after and is refused as a running turn. A
startup failure gives the claim back (`revertAgentStart`). A `turn_admissions`
row (m242) lives until the spawn ([turns/recovery.md](../turns/recovery.md#turn-admission)).

The turn runs only on the routed model (`isOnChildRoute` compares the catalog
key, so `claude-sonnet-5-5-xhigh` is on route `sonnet-5.5`) and on a connected
provider. A composer pick, a retry aimed elsewhere, agent
pins, a fallback, a cooldown or budget move off the route are refused or
dropped, with a plain sentence for the person (`turnRefusalMessage`). A refused
retry reaches Auto as a failed end with that sentence (`startDeliveredTurn`
`failure`), never an empty success. A usage-limit continuation of a child saves
its delegation and tree with its stop; refused, it keeps the stop and
**Continue**, and Auto gets a note with the sentence without reading the
delegation again (`continueAfterLimit`, `noticeAutoOfRefusedContinue`). A note
Auto did not take shows in the child's transcript.

A reading role (Scout, Planner, Investigator, Reviewer) cannot write: Read, Grep
and Glob on Claude, plus a Bash allow list of read commands for a Scout and a
Reviewer (`git log`, `diff`, `show`, `status`, `branch`, `ls-remote`, `gh pr
view`, `gh pr diff`, `gh api` GET), in plan mode for a Planner and an
Investigator and in `default` mode for a role with that list; the read-only
sandbox on Codex (read-only commands still run), `--mode plan` without `--force`
on Cursor.
