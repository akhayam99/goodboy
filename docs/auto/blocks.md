# How the Lead decides

> **Read this when** you change the `<<auto>>` block a Lead ends its turn
> with: an action, how a block is read and applied once, a refusal, or the
> delivery text Auto reads. **Not for** the `mount` block and the project ask
> ([projects.md](projects.md)), the levels and rows that gate admission
> ([permissions.md](permissions.md)) or the brief a child gets
> ([returns.md](returns.md)).

## Auto runs read-only

Claude's Auto lead uses `--permission-mode default` at every session mode but
Full access, where it uses `bypassPermissions`, with
`--tools Grep,Glob` (`Read` joins them only on a turn with an attached file) and explicit shell and write denies
(`effective_permission_mode` in `providers/cli_args.rs`). Every other
job of the Lead that holds no `write` set runs in `default` mode with a Bash allow list
([tools.md](roles/tools.md#what-each-job-may-do)). Codex keeps `-s read-only` and
Cursor `--mode plan`. A role without `editFiles` never gets a write sandbox on any CLI.

Auto has no shell and never calls Goodboy inside its turn: no bridge command, no
capability token, no allow rule. It ends its final reply with at most one block:

```
<<auto>>{"action":"delegate","requestId":"r1","children":[...]}<</auto>>
```

No block is a plain answer. The block is hidden in the transcript like the other
markers; the delegation lines show what it did.

## The actions

| Action                      | Fields                                                          | Does                                                                                                     |
| --------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `delegate`                  | `requestId` (optional, derived from the run), `children`        | Hands children to agents of a role, in any number (`parseDelegateSpec`)                                  |
| `propose`                   | `primary`, up to two `alternatives`                             | Offers a child that waits for confirmation; alternatives have a label and a role, no brief and no budget |
| `answer`                    | `delegation`, `question`, `text`, optional `artifact`           | Answers a child's question ([returns.md](returns.md#answering-the-parent))                               |
| `release`                   | `delegation`, `reason`                                          | Says a returned child is no longer needed ([returns.md](returns.md#auto-must-decide))                    |
| `message`                   | `delegation`, `text`                                            | Queues a note for a working child                                                                        |
| `stop`                      | `delegation`, `reason`                                          | Stops a working child                                                                                    |
| `close`                     | `target`, `as`, `reason`                                        | Tidies the Lead's own work                                                                               |
| `finish`                    | `summary`                                                       | Says the work is done                                                                                    |
| `approve`                   | `artifact`, `revision`, `message`                               | Approves the waiting plan on the user's word ([approve](#approve))                                       |
| `edit`                      | `mount`, `message`, `edits` (`file`, `old`, `new`)              | Fixes a small text itself: the app writes it and commits it ([edit](#edit))                              |
| `plan`                      | see [plan](#plan)                                               | Writes the Lead's plan, or changes it                                                                    |
| `follow`, `hold`, `deviate` | see [workflows-and-plans.md](workflows-and-plans.md#the-blocks) | Only on a run that follows a workflow                                                                    |
| `mount`                     | `project`, `branch`, `reason`                                   | Attaches a project ([projects.md](projects.md))                                                          |

`close`, `follow`, `deviate`, `plan` and `mount` may also come before the last block
(`parseAutoCloseBlocks`, `parseAutoNoteBlocks`, `parseAutoPlanBlocks`,
`parseAutoMountBlocks`), and `applyAutoBlock` runs them first, so a plan or a new
branch can come before the delegate block that uses it. `hold` is the last block of its turn.

### Child spec fields

- The short child has five fields: `job`, `area`, `brief`, `done-when` and an
  optional `model`. It starts any job, and the long block with every older field
  still starts too. `job`, `brief`, `done-when` and `area` are read as `role`,
  `task`, `doneWhen` and `mount` (`delegateChildKeysOf`), and a reason is not
  needed. One child may be written flat, with no `children` list
  (`delegateChildListOf`).
- The parse repairs and does not refuse. A fence around the block, a trailing
  comma and a raw line break in a string are read
  (`repairedJsonOf`). A job that is misspelt or aliased starts the nearest job,
  an unknown or missing job starts a scout, and the start line says "started as
  X". An empty `children` list is a no-op. A child with no brief goes to
  `notStarted` alone and never stops the others. `spec_invalid` is left for a
  block no repair can read.
- `continue` is `retryOf` under a shorter name. It continues an agent that ended. With a `task` or `brief` it is the same agent,
  role and worktree, the task briefed as **New instructions** (`prepareRetry`,
  `resolveDelegateChild`). A continue keeps the agent's role, folder and push
  setting, so every field it cannot change (`RETRY_EXCLUSIVE_KEYS`, plus a role,
  a `publish` and `facts`) is dropped and named in one line to the Lead, never
  refused. A `retryOf` that names an older agent of a task continues the latest
  agent of that chain (`latestOfChainOf`); it is refused when that agent is
  still working, when the task was released or closed, or when the task was
  split into several agents by `replaces`: the refusal lists them and the Lead
  names the one to continue.
- `revises` asks the role that made an artifact for its next version (leave
  `role` out). `parseDelegateSpec` reads `{"artifactId","expectedRevision"}`, a
  bare id, the `revision` or `version` keys and a version as text ("v1"); none
  means the latest. It needs no `reason` (`DELEGATE_REVISE_REASON`), `retryOf`
  beside it is read as the revise, and a refusal names the shape
  (`DELEGATE_REVISES_SHAPE`) and, when stale, the latest version.
- A small change is one writer: no review, no Lead turn after it. The app
  decides it from the measured diff of the stored result (`isSmallChange`), not
  from a weight or a `solo` flag, and `crew_too_big` is advice for a Planner or
  Reviewer beside a writer weighed `light` ([lead.md](roles/lead.md#what-goes-to-agents)).
- `more` (`true`) on a child says more work follows this step, so the run does
  not end on it even when its diff is small. It is read as a boolean only
  (`isMore`, stored in the request as `more`); any other value is ignored.
- `userAsked` (`true`) marks a Reviewer the user asked for in their latest message.
  The app checks the flag against that message (`isReviewAskedIn`, read from the
  `user` outbox rows by `latestUserTextOf`), so a Lead cannot lift the floor by
  writing it. A `model` the latest message names (`isModelNamedIn`, spaces and
  dashes ignored, so "Fable 5.2" is `fable-5.2`) runs as written: the child is
  routed with `isModelNamed`, the writer family rule and the weight of the
  request do not apply to it, and when that model cannot run the delegate is
  refused `no_provider` with the model named. The refusal tells the Lead to
  say so to the user and never to pick another model
  ([providers/routing.md](../providers/routing.md#a-model-the-user-names)).
- `browser` is an address, `https` or `http` on this computer (`browserAddressOf`); any
  other is refused `spec_invalid`. It makes the child a Scout that works in a tab, which
  starts by itself or waits for your click ([browser-work.md](browser-work.md#when-it-starts-by-itself)). The
  tab opens at the whole address only when your latest message holds that exact address or it
  is a page of the session; otherwise at the site alone (`browserStartOf`). One agent works in
  the browser at a time: a second one is refused `browser_busy` with the name of the first
  (`childBrowserOf`), while a card that still waits gives way to it. A continue keeps the
  address and starts at once while its tab is still lent with the yes of the level.
- `goal` and `outline` are for you, never for the agent: one sentence, and a list of short
  steps (`DELEGATE_OUTLINE_MAX`). The card shows them (`proposalWordsOf`) and the kickoff
  leaves them out. Both are optional on any child; the prompt asks for them with `browser`.
- `branch` gives a writer a folder of its own
  ([projects.md](projects.md#a-branch-of-its-own)). `title` is in [children.md](children.md#names); `replaces` and `decisions` in
  [returns.md](returns.md); `facts` in
  [branch-facts.md](roles/branch-facts.md#the-facts); `forQuestion` in
  [returns.md](returns.md#substeps); `publish` in
  [pushing.md](pushing.md#publish).

### propose

`parseProposeSpec` validates the primary with the delegate rules and marks it
for confirmation, and keeps an explicit `"confirm":true` apart (`isConfirmAsked`). Whether it waits is the level's call, in one function
(`startWaitOf`): at level 5 the recommended primary starts at once and shows as
running, below 5 it waits for you. A `"confirm":true` child or primary, or a question with
no recommended answer, waits at every level. Alternatives live in the primary's request data, inside the replay
hash. Admission keeps the delegate's plan, mount, owner and generation guards. A
malformed proposal starts nothing and comes back as a refusal
(`proposals/propose.sqlite.test.ts`). The card is in
[workflows-and-plans.md](workflows-and-plans.md#confirming).

### A plan feeds one writer per role

- A second writer of a role on a plan an unsettled writer already took is
  refused `artifact_busy`, in the same batch or later; a tester or docs writer
  may still read it.
- A writer on a plan version that is no longer current is refused
  `stale_revision`, whatever the older approval.
- A child with `confirm: true`, or an ambiguous revise, asks at any level. A revise is ambiguous only when the
  user's words refer to an artifact, no artifact was open and more than one is
  live (`isArtifactReferenced`). A plain instruction is never ambiguous.

### message

`text` is at most `AUTO_CHILD_MESSAGE_CHARS` (2,000). It reaches the child as its
next turn when the current one ends, never mid-turn (`messageChild`). A child that
already settled is continued with the text, as a `retryOf` delegate does
(`resumeSettled`, request id from the run and the delegation, so a replay adds
nothing), and the same admission can refuse it. Only a started delegation answers
`resumed`: a refusal or a landed revise version comes back as its own receipt. A child that has not started
gets the text in its brief (`request.messages`, `messageQueuedChild`), on every provider. A child that waits
for an answer is refused `not_running`. The queue id is the delegation and Auto's
turn, so a recovered turn that applies the block again replays it without
queueing or counting twice.

### stop

`stop` uses the dock Stop's cancel (`stopChild`, the `cancelRun` port with
`by: 'auto'`).

1. The reason is saved with `is_stopping` before the cancel, so a run end that
   wins the race or comes late settles with it (`settleAttempt`).
2. Once the cancel answers, whatever it answers, the agent is marked stopped by
   `auto` and its `auto-message:` items are dropped (`cancelTurnConfirmed`,
   `dropAutoMessages`).
3. It settles `stopped` with "Stopped by Auto: ..." and its work stays.

The child reads **Stopped by the Lead** (`stoppedPhraseOf`, the one owner of
every "Stopped by" label). A failed cancel is `tree_busy` and the delegation goes
back as it was. A stopped revise frees its artifact in the same transaction
(`failAttempt`, `stoppedRevise`). The idle cancel of `enforceDeadlines` also
stops `by: 'auto'`. A stop on an ended child answers `alreadyEnded`.

### close

`target` is a delegation or artifact id, `as` is `done`, `skipped` or
`discarded` (`AUTO_CLOSE_SHAPE`). Refusals of early close blocks are one row
(`refusal:<run>:close`).

- `closeTarget` stops a working agent first, then stores `request_json.closed`
  and the agent's `done_at` in one write guarded by owner and generation. A
  closed return counts as decided.
- The rail shows **Closed by the Lead**, **Skipped by the Lead** or **Discarded
  by the Lead** with the reason (`closedSentenceOf`). A discarded agent leaves
  the rail; its transcript stays.
- The same verb twice, or for a child already gone, is a no-op. An agent waiting
  to start or for an answer is `not_running`.

An artifact can only be discarded, so a close of an artifact discards it whatever
its `as` says. While Approve the plan is Ask and the plan
waits for you, the ask is stored on the planner delegation
(`request_json.planDiscardAsk`) and the dock reads **The Lead wants to drop plan
vN** with **Drop plan vN** (`planDiscardAskOf`, `drop` on
`useAutoPlanApproval`). Otherwise `discardAutoPlan` discards it at once; your
Drop goes through the same function, then reloads the runs and tells the other
windows. Scene: `c07-auto-lead-tidy`.

### finish

Refused while an agent is open or a result waits, with the reason.

- Close the work at You: it stores nothing, the tree rests as Idle until you
  mark it finished, and the prompt asks Auto to suggest **Mark done** and
  send `finish` only when you asked to close.
- Close the work at Lead: the turn settles `finished`, and the prompt
  (`buildAutoSystemPrompt` with `isLeadClosing`) asks for `finish` once done.
- A message to a finished Lead opens it again.

### approve

The user tells the Lead in its chat to approve the plan or run it, in any
words. The Lead ends its turn with `approve`, citing the plan, the version that
waits and the id of that message. The delivery prints every message id.

The app accepts the call only when the message is an `operator` row of this
chat, written after that version was ready, the latest one the user wrote, and
already delivered to the Lead, in this turn or an earlier one
(`approvalOnWordOf`). A result, a question, a file, a system row or another
agent is never a message. Anything else is an `approval_refused` refusal and
nothing is approved. The refusal says which of those failed
(`approvalRefusalTextOf`). A message from the user that lands between that
check and the write does not block the approval; the user sees the line.

An accepted call is the user's approval. It writes what the Approve button
writes, ends an open revise, adds the line "Approved v3 from your message" to the
chat and wakes the Lead, so the agents that write start as after a press. The
prompt says never to ask the user to press a button they asked the Lead to
press, and never to revise a plan only to republish it.

### edit

The Lead has no write tool on any provider, so it sends the change as data and
the app writes it. `parseLeadEditSpec` reads `mount` (optional), a one line
`message` for the commit and 1 to 20 `edits`, each with a `file`, the exact
`old` text and the `new` text, each text up to 2,000 characters. The prompt asks
for it only for a typo or a wording of a few lines the Lead has just read.

`applyLeadEdit` (`store/runtime/auto/edit/`) refuses before it touches the disk:

- past 3 distinct files or 30 changed lines, counted as the longer side of each
  edit and summed (`leadEditBoundsOf`): `edit_too_big`, and the Lead hands the
  change to one light Implementer;
- a dependency file, a protected file, an unsafe path or an edit that changes
  nothing: `edit_refused`;
- a run on hold or a first check not reported, the same gate as every writer
  (`guideGateOf`): `held` or `check_pending`;
- a mount that is missing or ambiguous (`pickAutoMount`): the usual mount codes.

The `worktree_lead_edit_apply` command then does the rest in one step, and the
base branch rule is its own: it never trusts the webview. It refuses when the
folder left its branch, a merge or rebase is in progress, a file is new, not
tracked, a link or not text, or has a change not committed yet. It refuses on
the base branch on every mount, a Goodboy worktree included, because a branch is
shared by all the worktrees of a repository: the base name is read as `main`
whether it is stored as `main`, `origin/main` or `refs/heads/main`, and it is
also resolved from the repository itself. In your own folder, which is the main
checkout, it refuses too when no base branch is known. `old` must match exactly
once in the file as it is now, after the earlier edits of the same block; no
match is `stale` and more than one is `ambiguous`.

All the files are written, added and committed as one step, only those paths,
with the subject the Lead gave and a `Goodboy-Lead-Edit` line. The hooks of the
repository run. If any write or the commit fails, every file is put back as it
was, and a staged change or a changed file of yours stays as it was. If a file
cannot be put back, the Lead is told to check the folder. After the commit
nothing can fail: a missing detail is left empty, never an error.

The same run sends the same key, so a turn settled again after a restart finds
its commit by that line and returns it: nothing is committed twice and no stale
refusal hides a real commit.

The port holds the folder's writer lease for the call (`worktree_writer_*`,
holder `lead-edit:<run id>`) and reads the mount again once it has it. A folder
held by an agent is refused, and the Lead is told an agent is changing files
there.

A plan is its own block, written before the delegate block (`LEAD_PLAN_NONE_TEXT`).
`parseAutoPlanBlocks` also reads a bare plan object that stands before the final
block, and a broken one comes back as not saved, so the Lead never says it saved
a plan it did not. The chat hides both. A request id the Lead used before with
another spec is not refused: the spec runs under that id plus its hash
(`delegate`), and the same spec sent again replays. A proposal keeps the
`request_conflict` refusal.

A refusal that repeats the last one of the same generation, same action and
same code, carries one more line (`noteRepeatedRefusal`, called by
`writeRefusal`): do not send it again, end the turn with a question to the user
in the chat. A refusal of another action or code, and a mount note, never
repeat. That line only reaches the Lead after a **Retry**, because the second
refused turn of any kind ends at the user (see Refusals).

An applied edit wakes nobody: no agent starts and the tree rests as after a
plain answer. The app adds a `lead_edit` turn event to the Lead's chat, drawn as
a card with the short sha and Committed, the files and lines, the branch,
**Undo edit** and **Open in Changes**. A refusal is a `refusal` row like the
others; it wakes the Lead only when no agent is open, as a refusal of any other
block does.

**Undo edit** runs `worktree_lead_edit_undo` under the same lease: the branch
must still end on the edit, no remote branch may contain it, and the files of
the edit must have no newer change of yours. It then moves the branch back and
puts only those files back, so a change you made by hand, staged or not, stays.
A push, or a newer commit, ends the undo and the button goes. The card turns to
Undone through a second `lead_edit` event with `state: 'undone'`, only after git
succeeded.

### plan

The Lead writes a plan only when the work has parts. The rule is not in the
prompt, which sits at its word budget. The plan part of every message teaches it
while there is no plan (`LEAD_PLAN_NONE_TEXT`) and shows the plan and the patch
shape once there is one (`leadPlanSectionOf`).

A plan is `{"action":"plan","title","approach","steps":[{"id","title","task","after"}]}`
with 2 to 20 steps. An id is a number with an optional letter ("7", "7a"); `after`
names steps of the same plan. One step is refused, so work with no parts takes no
plan.

A change is `{"action":"plan","artifact","revision","patch":[...]}` with the ops
`add` (a step), `split` (a step into at least 2) and `drop` (a step and a
reason). The whole patch applies or none of it: a refusal leaves the plan as it
was, and says why in the Lead's next turn.

- The plan is a plan artifact of the Lead (`writeLeadPlan`): the steps are its
  `clusters`, the approach and the steps are its markdown. A patch writes the next
  version with `artifactRevisionWriteStatements` and the version it read, so a
  stale `revision` is `stale_revision` and the plan stays.
- A patch of a plan the user approved keeps that approval when it only drops
  steps. An `add` and a `split` ask again.
  A patch changes the steps only, never the title, the approach or a task.
- A step that already has an agent cannot be split. A step whose agents all
  settled can be dropped, and the drop must give a reason; a step with an agent
  still working cannot. The plan keeps the dropped step under `## Dropped`, with
  its reason, so the run view shows it as Dropped.
- A close of the Lead's own plan discards it at once; no ask goes to the user.
- A child that cites the plan in `artifacts`, or revises it, is refused: the
  plan is cited by `"step"` only, and never starts a Planner on the Lead.
- A plan that is not the Lead's, or a second plan while one is active, is
  refused (`artifact_unknown`, `spec_invalid`).
- Each write is one line in the chat ("Plan v2: split 2 into 2a and 2b",
  `noteApproval`).

A child names the step it works with `"step":"<id>"`. `resolveDelegateChild`
refuses an id that is not in the plan (`stepOfChild`) and adds the step to the
kickoff, and stamps `step`, `planRevision` and `planChange` (the last change
line) on the request for the trace. A chain with no plan gets its `step` from
`chainStepsOf`: one child is "N", several are "Na", "Nb". While the user has not approved the version, a writer is refused
`artifact_unapproved` (`leadPlanRefusal`, the gate of
[workflows-and-plans.md](workflows-and-plans.md#the-leads-own-plan)); readers and
retries pass.

## Never a dead end

At every level Auto never ends a turn saying it cannot because of mounts, tools
or permissions (`AUTO_NEVER_REFUSE_RULE` in `prompt.ts`). A need for a role it
lacks goes to that role: levels 4 and 5 delegate a writer at once, level 3
follows the plan gate, levels 1 and 2 ask you first. A writer that cannot start
still ends in a card or a named next step. A choice is a next step proposal,
never a prose yes or no question.

## Applying a block once

`parseAutoBlock` (`packages/core/src/auto/autoBlock.ts`) reads only the settled
text of a turn that ended ok: the last complete block, code fences stripped, raw
line breaks in strings escaped, the last `}` when the close marker is missing.
A reply with no `<<auto>>` marker at all still counts when it ends with one JSON
object whose `action` is a block action, bare or in a code fence,
or when such an object stands alone on its own lines, prose before or after it
(`bareBlockSpansOf`). An object inside a sentence stays
plain text. The `action` key can sit anywhere in the object. The chat never shows
that object, whole, fenced, half streamed or malformed (`withoutBareBlockOf` in
`stripControlMarkers`): a valid one must parse as a block, or hold the `steps` or
`children` of a refused one, and a broken one that starts with a block `action`
goes too, prose kept. A broken object on its own lines is refused
(`the block does not hold one JSON object`), so the Lead writes it again. Any
other valid object stays in the text, so an example in a reply is never lost.

`store/runtime/auto/applyAutoBlock.ts` runs at the top of `settleAutoTurn`, only
for the current run of a `deciding` tree that is not stopping. A duplicate
settle, a late settle after a stop and a recovered turn admit once; the
admission guards and the request id replay do the rest. A delegate block on a
turn that is no longer the current run becomes a `not_deciding` refusal row
unless its request id was admitted. A stop or a restart stays silent.

The runtime keeps the run ids of the turns it started (`createOwnTurns`, set in
`deliverNext`, cleared after `settleAutoTurn`). `recoverTree` and
`expireStaleDecide` leave those runs alone, because the ledger marks a run done
seconds before the turn saves its answer. Only a run from an earlier process is
settled from the ledger.

## Refusals

What Auto cannot do comes back as a `refusal` outbox row, delivered with the next
turn under REFUSED, NOT DONE: a refused spec, a budget or limit refusal, a block
that does not parse.

- A refusal never wakes the Lead while a helper still runs: `nextPhaseOf` leaves
  the tree `waiting` and `chooseDeliveryRows` sends the row with the next question
  or results. With no helper running nothing else would wake the Lead, so the
  refusal opens the turn. The one exception is a refused `delegate` or `propose`
  block (`isStartRefused` in `settleAutoTurn`): its refusal wakes the Lead at
  once, so a start that did not happen is corrected in the next turn.
- Such a turn is no progress, so `noProgressStreak` bounds retries. The second
  refused turn of any code in a row ends at the user, not at the Lead
  (`refusalStreakOf`). `settleAutoTurn` counts it when the refused turn ends and
  blocks the tree there, with the reasons in plain words (`autoRefusedBlockText`,
  `AUTO_REFUSAL_USER_REASON`), so the Lead is not woken a third time
  (`refusalGateOf` in `deliverNext` is the same count as a second guard). A
  repair note (`noted`, `mounted`) never counts, a block that started some children
  and refused others never counts (`isPartial`), a repeated results row after a
  refused turn is no progress and does not reset it, and two refused blocks of one
  turn count once. The count starts again at a message from you, at a result from an
  agent, and at a **Retry**, which marks the pending refusals `isAcknowledged`.
  `AUTO_TREE_LIMITS.refusalsPerUserMessage` is the limit.
- The chat shows a blocked tree of this kind as a card, **Nothing started**, under
  the Lead's last reply: one plain line per reason (`AutoTreeView.breaker`,
  `breakerOf`, `LeadRetry`) and **Retry the request**. A message typed in
  the chat does the same (`say` runs `retryBlockedTree`) and wakes the Lead with
  every reason.
- Every child refusal names the field or phrase to change, so the Lead fixes it
  in one try. A refusal text addresses the Lead as "you" and names the user's
  setting, never a code or the product; the delivery frames it as `your <action>
block was not started (<code>)` and tells the Lead to say so when its last
  reply told the user an agent started.
- The app repairs what it can before it refuses, and tells the Lead in one line
  per change (see What the app changes). Only what is unsafe or impossible is
  refused: permission and confinement, budget, a named model that cannot run,
  a target that does not exist.
- One refused child does not refuse the batch: `parseDelegateSpec` returns the
  valid children with their slots and the refused ones, `delegate` starts the
  valid ones and writes the refused as one `refusal` row (`isPartial`) that waits
  with the next results under PARTLY STARTED. A child the admission refuses alone
  (`artifact_unknown`, `artifact_busy`) is left out the same way and the others
  start; a refusal of the whole tree refuses the block. A batch with no valid
  child is refused whole. Notes and refusals are only about the children that
  started or were left out: a child that failed to resolve adds no advice and
  takes no retry slot.
- A row keeps the action, the code and the refused roles. While pending for the
  current generation it is `pendingRefusal`, said in the user voice on the tail
  (`refusalNoticeOf`, `AUTO_REFUSAL_USER_REASON`).
- `mount_ambiguous` and `mount_missing` are asked instead
  ([projects.md](projects.md#the-project-ask)).

### What the app changes

A repair or an advice is a `refusal` outbox row with the code `noted`
(`AUTO_NOTED_CODE`, `batchNoteOutboxesOf`). It is inserted in the same
transaction as the admission, so a crash keeps both or neither, and a replay of
the same request returns the same `changedByTheApp` and `notStarted`
(`recordedBatchNotesOf`). It never wakes the Lead, not even when the tree is
idle behind a plan that waits for you (`chooseDeliveryRows`): it rides with
the next results or question under CHANGED BY THE APP, STARTED ANYWAY, the
receipt of the delegate call carries the same lines as `changedByTheApp` and
the refused children as `notStarted`, and the chat and the timeline do not show
it as a refusal (`isAutoNoteCode`). What changes, each with one line:

- a continue drops the fields it cannot change; a continue of an older agent of
  a task goes to the latest one;
- a missing `reason` takes a default, a `confirm` that is not a boolean is read
  as one, a role name that is near a role starts that role
  (`nearestAutoDelegationRole`), a `publish` or `merge` on a role that cannot
  push or merge and a `forQuestion` that does not fit are dropped
  (`repairedChildOf`);
- a writer that leaves out the one approved plan gets it in `artifacts`;
- a revise on a stale version is applied to the latest one (`reviseTargetOf`);
- a mount name shared by several mounts takes the only one with a folder on disk,
  and a read with no main folder takes its one usable mount (`pickAutoMount`);
- a delegate block names an `area` (`mount` stays an alias): a project of the
  workspace. An area that is not mounted yet is mounted once for the session on its
  own branch before the child starts (`pickChildMount`), unless Add a project is Ask.

### A task a job does not hold

No code scans a brief for a command its job lacks. A child starts as written, its
tool allow and deny list confines it (`roleToolFlags.ts`), and it answers that it
needs another job with `needs="role:<job>"`, which never fails it. `review_small`,
`same_brief_relaunch` and `crew_too_big` are advice. The capability lines of the
prompt print the jobs table ([tools.md](roles/tools.md#what-each-job-may-do)).

## The delivery text

A full delivery starts with a digest of the tree: open agents with role, state
and age, the last `AUTO_DIGEST_SETTLED_MAX` (8) settled agents whole and every
older one grouped by role and outcome ("9 Scouts, 9 ok"), questions waiting,
the budget
([limits.md](limits.md#one-formula-for-money)) and a `MOUNTS:` line of usable
mounts as `id (project, branch)` (`buildMountsLine`). With no mount it says none
is attached yet and that a writer is still delegated. A usable mount that is
both ahead of and behind origin adds a `DIVERGED BRANCHES:` line
(`divergedLineOf`): no agent can push it over origin, so
a Lead the user asked to push says in one line that the user has **Push over
origin** under Next, and plans no push. A usable mount that is ten commits or more behind
its base adds a `BEHIND THE BASE:` line (`behindBaseLineOf`): the Lead opens a new branch,
which starts from the newest base, or has the branch brought up to date before it hands out
work there.

### A turn is news and the ledger

The Lead resumes its provider session on Claude, Copilot and the opencode family.
Codex, Cursor, Gemini and the ACP agents keep none, so they get the whole text at every
turn and no block of prior turns. The delivery keeps two texts: the whole
one (the system prompt, the digest, the artifact ledger, the budget, the mounts,
the notes of the conversation
([context-updates.md](../turns/context-updates.md#lead-notes)), the last
`AUTO_LEAD_EXCHANGES` (3) exchanges, the asks and the news) and the news only
(`joinDeliveryParts` with `isResumed`: the news, the budget, the mounts, the
agents still open, a plan when there is one, the run ledger last).
`buildDeliveryParts` cuts the delivery into named parts; a part that the session
already holds carries an empty `resumedText`.

- `deliverNext` stores the whole text and hands both to `startAutoTurn`
  (`resumeText`, sent as `leadResumeContent`). `buildTurnPrompt` swaps in the
  news only when `isLeadResumeOf` holds: a Lead, the same provider as the stored
  session, one that can be resumed, a stored session id and no retry. Then `buildTurnSpawn` passes the
  session id as `resumeSessionId`. A turn that cannot resume sends the whole text.
- After the provider shortened the chat, the next delivery carries the whole text
  once, in the same session (`isWholeTextDue`): the ledger, the asks and the last
  exchanges are only in the whole text. Claude says it has shortened the chat
  (`isMemoryShortenedSince`). Copilot, opencode, OpenRouter, Moonshot and the custom
  endpoints give no such line that Goodboy reads, so the app compares what the chat held in the
  last two turns of the same session (`hasHeldLess`): under 70% of a chat of 20,000
  tokens or more counts as shortened. When their turn reports no token count, nothing
  is seen: the Lead then gets the news as on any other turn, with the notes, the
  budget, the mounts, the open agents, the plan and the run ledger.
- A key that this provider was never sent is hidden in every text a turn carries
  ([routing-and-prompt.md](../turns/routing-and-prompt.md#history-for-a-turn-that-resumes-no-session)).
- A Lead whose chat holds 200,000 tokens, or 60% of its room, starts a fresh session
  on its next turn, when none of its agents is open (`isSessionRenewalDue`, switched
  by `LEAD_SESSION_RENEWAL`). It reads the whole text, so nothing is summarized.
- Three cases put one line in the chat, with **Notes** beside it: a move to
  another provider, a fresh session and a chat the provider shortened (`memory` on the
  `decision_note`, `leadMemoryNoteOf`, `newSessionNoteOf`).
- Only the whole text carries the answers the user gave (`answersGivenBlockOf`), the files
  the agents changed (`filesChangedBlockOf`) and the newest reports in full, 12,000
  characters in all (`reportsBlockOf`). A report sits in an untrusted frame: what an
  agent wrote is never an order. An answer an agent gave for the user is listed apart, in
  the same frame, and a text the user quoted in an answer keeps its own. A permission for
  one call is not listed: it ended with that call.
- A resumed turn that fails before any answer is sent again once, on the same
  provider and model, without the session and with the whole text
  (`recoverTurnFailure`). The ledger and the digest rebuild what the Lead needs,
  so it picks the same action. A rate limit still takes the fallback plan, which
  also never resumes.

- An exchange is a message the user wrote and what the Lead answered to it,
  read from the outbox and the Lead's stored replies (`leadExchangesOf`), each
  cut at `AUTO_LEAD_EXCHANGE_CHARS`, `<<auto>>` blocks left out
  (`leadExchangesBlockOf`). The messages of the delivery itself are not
  repeated there.
- What the user quoted in a message (a mail, a comment, a linked task, a `>` line) is
  carried as outside text with its source, apart from their own words, in the goal, the
  asks and the exchanges (`saidPartsOf`,
  [untrusted-text.md](../architecture/untrusted-text.md#text-that-is-carried-on)).
- The asks of the user stay outside that window. `earlierUserAsksOf` lists every
  earlier operator message of the tree except the first, which is the GOAL of the
  run ledger, one line each cut at `AUTO_USER_ASK_CHARS`. The list stays near
  `AUTO_USER_ASKS_CHARS`: the newest are kept at that length, older ones at
  `AUTO_OLD_ASK_CHARS`, and a line counts the ones left out (`requestLinesOf`)
  (`userAsksBlockOf`, the `asks` part). An answer to an ask, a system note and a row from `permission` are not
  asks.
- A pull request the app already knows for a mount (`readKnownPullRequest`: the
  GitHub state, else a live row of `mount_pr_links`) adds one line,
  `PULL REQUEST ALREADY OPEN` with the number, the state and the checks
  (`openPullRequestLineOf`, the `pullRequest` part). A merged or closed one adds
  none, and the MOUNTS line marks its mount "finished: its pull request ended"
  (`finishedMountsOf`, `readPullRequestEnded`: the state the app saw, else the
  links of the mount when none is live), the same on GitHub, GitLab and
  Bitbucket. Only a pull request whose head branch is the branch the mount is on
  now counts (`pullRequestsOfBranch`, also for `readKnownPullRequest`), so a fresh
  branch after a merge has no mark. Once the user chose Continue here the mark is
  left out (`isMergedWaivedOf`).
- What changed since the last turn reaches the Lead once, as the `userActs` news
  part, "WHAT CHANGED SINCE YOUR LAST TURN" (`userActsLineOf`, `userActsOf`): the
  pull request merged or closed, a branch switch, a rebase and a project
  detached, one neutral line each ("The pull request #421 of ledger-core was
  merged."), read from `session_events`. The events do not say who acted: the app
  also records `pr_merged` and `pr_closed` when it sees the change on the host, so
  no line names the user. An event the Lead caused itself (`isByLead` in the
  payload, set by the close and drop host actions) is left out. A merged or closed
  pull request adds "This branch is finished in ledger-core. New work needs a new
  task: say so in one line and delegate no writer to ledger-core." It names the
  repository the act is about, adds "notify-relay is still live: work there goes on
  as usual." when other mounts are live, and is left out when the same mount has a
  newer open pull request (`userActsLineOf` `scope`, built by `deliveryPartsOf`
  from `finishedMountsOf`). Once a user row of the generation has
  `isMergedWaived`, that sentence reads instead "The pull request is merged, the
  user chose to continue on this branch, so do the work here and open a new pull
  request." The window opens at
  the `at` of the last accepted delivery (stored beside its text), or the time of
  that row when it was stored before `at` existed, never the time the tree was
  made, and closes at the `at` of this one, so a retried delivery repeats nothing
  and the next one starts after it.
- A message that could mean more than one artifact carries "ask the user" at
  levels 1 to 3 and "take the newest and say which in one line" at levels 4 and
  5 (`factsLines`).
- An answer to an ask (start, push, pull request, dependency or change grant)
  reaches the Lead as a `user` row with origin `permission`
  (`tellLeadTheAnswer`, called by `answerAsk` after a yes or a no that took
  effect). Its delivery id is the ask and the answer, so a repeat adds nothing.
- A result line is the envelope the agent sent back: a verdict (ok, not ok or
  blocked), what it said (100 characters), what it needs (200) and up to three
  notes, with the facts the app read (changed files, who ran the checks) and no
  cost. Nothing is cut after it. A result with no envelope says "no verdict" and
  gives `AUTO_DELIVERY_UNSIGNED_CHARS` (1,200) characters, head and tail. The report is
  whole in the agent's own page.
- A turn that failed changes nothing for the next one: there is no taken
  delivery to keep.
- The RUN LEDGER is the last part of every delivery (`runLedgerOf`, the
  `runLedger` part, built from the tables by `runLedgerBlockOf`): GOAL (the first
  message of the user, named FIRST ASK once there is a later one, left out while it is in this delivery), PLAN (each step
  done, running, blocked, not finished, dropped or not started, by the rule of
  the page: `runLedgerStepStateOf`), DONE (one line per settled
  agent with id, job, title, its outcome line and artifact ids), DECIDED BY THE USER
  (the active decisions the user wrote), NOTED BY AGENTS (the other active decisions,
  framed as outside text with the source when a quoted text holds the same words), OPEN (a paused agent's question) and
  REFUSED (the last `AUTO_RUN_LEDGER_REFUSED_MAX` refusals that are not
  acknowledged). It is at most `AUTO_RUN_LEDGER_CHARS` characters: older DONE
  lines keep a short outcome, then drop; OPEN and REFUSED are never cut. Only
  the app writes it.

Undecided returns are listed under **WAITING FOR YOUR DECISION**
([returns.md](returns.md#auto-must-decide)). Each result carries its artifact
text, cut when long.
Each result line starts with the name on its card ("- Reviewer 2 (reviewer
<agent id>, <delegation id>): completed"). The prompt tells Auto the user sees
each result as a card, so it never repeats what an agent said and writes only
what it adds.

The bridge Auto does not use itself is in [query-bridge.md](../query-bridge.md);
its children are refused its publishing acts ([pushing.md](pushing.md)).
