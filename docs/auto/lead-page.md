# The Lead page

> **Read this when** you change the Lead page frame, the agent count, a branch's
> Runs tab, the Lead state
> words, or the ⌘K Lead rows. **Not for** the chat and dock in the centre of
> the page ([chat.md](chat.md)) or how one child reads
> ([children.md](children.md)).

## Spend and the agent count

- Spend counts each agent once ([limits.md](limits.md#spend-on-screen)). No branch
  row shows a share of it.
- The head row says no agent count. The Runs rows read it from
  `agentCountLabelOf`.

### A branch's Runs tab

A Lead is one row of the tab like any other run: dot, title, state word, age and a
verb. It carries no spend there. See
[branch-work.md](../navigation/branch-work.md#runs).

## The Lead page

`LeadPage` (`features/session/components/LeadPage/index.tsx`) frames an Auto run
at the address the Auto page always had (`s/{session}/workflows/agent/{agent}`),
for its root and every agent under it. `AgentOverlay` draws it whenever the shown
agent's root (`resolveRootAgent`) is of kind `auto`, keyed by the root, and
`AgentDetailPane` alone otherwise. The centre is the shown agent's
`AgentDetailPane`: the chat and `AutoDockLive` for the root, the transcript for any
other.

There is no Agents rail: the left slot of the frame stays empty on a Lead page, and
the chat takes the page at the reading width (`PAGE_MEASURE.agent`). The run head
holds a **Chat | Agents** switch (`RunViewSwitch`, state in `useRunView`, kept in
`Focus.runView` so reload, Back and Forward restore it). **Agents** swaps the chat
for `RunGraph`, in the same column (`PageColumn width="measure"`). It reads from the first
request to the last, like the chat.

- **Entries.** `requestEntriesOf` (`features/session/work/`) gives one entry per request: what
  the person asked, what the Lead answered, what came out and who did it. It is pure, and it
  reads the tree view, the graph of `runGraphOf` and the Lead's transcript (`leadSpeechOf`).
- **The request** is the person's own words (`messageAuthorOf`). What Fido added shows only in
  the open entry, and a message Fido wrote whole says **Fido wrote** beside its time.
- **The answer** is the last text the Lead wrote before it read the next request
  (`leadAnswersOf`). A closed entry starts at its first full sentence (`answerTextOf`): no
  heading, code block, table or lead-in. A sentence keeps its path, commit id or command as
  code, cut when long (`answerPartsOf`). Only a sentence made of nothing else is skipped. A
  first sentence of one or two words stays before it. An open entry shows the whole answer.
- **After a Stop** every request stays, from every generation of the tree (`requestMessagesOf`),
  and so does the one that starts the run again.
- **What an agent wrote for the Lead** stays inside its opened `AgentStory`. The line under an
  agent holds the app's own words, its live phrase or its question (`agentLineOf`), and one that
  waits for a folder says who uses it, as in the chat (`folderWaitTextOf`). One
  exception says why an agent ended not ok when nothing tried it again: the first plain
  sentence of what it said (`plainSentenceOf`), or nothing.
- **A request nobody answered** has its own line under the state (`RunAgentUnanswered`) and
  its own part in the story (`StoryUnanswered`). `listUnansweredRequests` reads the denials
  `retireAsks` wrote, for the last run of each agent, once with the tree view. A card nobody answered
  carries `isUnanswered`; any other denial says its own reason, which `denialReasonOf` words for the person: the Lead keeps the text of `childAskVerdictOf`. The chat of
  the agent keeps the same sentence where the card was (`UnansweredRecord`). Overview and
  Board don't show it, and it changes no count.
- **Not ok** leaves the sentence and the mark of an entry only when the same work was done
  again and ended ok (`laterAttemptsOf`): its declared retry, or a later agent of that role on the
  same task. An edit, another agent or the words of the Lead never take the red away. The
  agent keeps its own red mark. While a retry is at work the sentence leaves it out.
- **State** has one source, `rowConditionOf`. The ring, the word, the sentence and the folds
  read it. A stopped agent is gray, and one the Lead tried again stays red.
- **The sentence** (`workTallyOf`) counts from the same entries. A coloured word goes to the
  first of its kind, and a second press goes to the next. It says who stopped the run from the
  Lead's own `stoppedBy`. It says "answered" only when every request has an answer, and
  nothing about answers while one is still being read.
- **Open and closed.** An entry that runs, waits or stands alone is open. `useRunFolds` keeps
  it open once it was shown so, and keeps each choice of the person in `Focus.runView.folds`.
  Over eight agents in one place, the done ones fold behind one line. A done step of the plan
  folds while the request is live.
- **Nothing moves under the pointer.** The folds hold while the pointer is on the list, and
  `useSteadyScroll` keeps the row under it, or the first row in view, where it is. A live run
  follows its end only when the page is already there.

The marks are `RunRowMark` in three sizes over `AgentRowNode`. The scenes `run-agents-*` hold a
finished, a running, a small and a forty agent run. `run-graph-old` holds the shape of an old
run, and `scripts/validateScenesRunGraph.mjs` measures the column and the marks in it. The head
shows state, time and spend (`RunHeadFacts`), and **Starts in** is in the menu.

An agent has one address everywhere: its role and its graph number, "Reviewer
4.1" (`agentAddressOf`). The chat card, Activity and the title of the agent page read it
from the same graph. A link to a story is `Focus.runView.storyAgentId`
(`openAgentStory`): it opens the run's Agents view, opens the request that
holds the row and opens the story, and Back and reload restore it. An agent the
graph no longer holds opens the view with no story. The Lead prompt keeps its
own role ordinal (`autoChildLabelsOf`), so the text Auto reads does not change. Each agent is a
line in the chat; a click or Enter on it opens that agent's page, and the selection
is the address, so reload, Back and Forward restore it. A queued note shows in the
composer tray, with its own Edit and Remove.

## How the graph is built

`runGraphOf` (`features/auto/graph/`) turns one `AutoTreeView` and the agents of
its session into the rows, folds and counts of a run, memoized on the view.
`numbersOf` gives the numbers, `runParentsOf` finds the result a run read,
`refusalFoldsOf` folds a `spec_invalid` refusal into the request after it, and
`foldsOf` folds a finished request. The refusals come from `refusalsOf` in the
auto-view slice (`AutoTreeView.refusals`), over pending, claimed and accepted
rows, so a refusal a Lead turn has claimed stays drawn. The requests come from
`requestMessagesOf` (`AutoTreeView.requests`): every accepted note after the one
that opened the generation, so a follow-up sent while no agent works opens a
request too. The state of a row is `agentStateOf`, the spend is
`agentSpendById`. `spawnedByRunIdOf` reads the field of a delegation that
records the run that started it, and returns null for a row older than it, which
then numbers at the top level. `agentEventsOf` lists the events of a run newest
first (changed files, a verdict, a refusal, a move to another model, sent back
or continued by the Lead, a question for you, a plan written or approved, a
report, your request), each with its subject, the other agents it names, a tone
and sentence parts as data. A folded request carries `reportCount` and its time
span next to the counts, from the same rows as the graph.

A delegation row keeps the Lead run that admitted it in
`auto_delegations.spawned_by_run_id`. `admitBatch` in
`store/runtime/auto/admit.ts` writes the run id; `continueChild` and the
adoption insert leave it NULL. The delegation read model and `AutoTreeView`
carry it as `spawnedByRunId`, and `sameAutoTreeViews` compares it so a view
redraws when it changes.

## Lead state words

A Lead reads one word of the shared table (`NAMES`): **Running**, **Needs you**,
**Stopped** or **Done**, and **Needs approval** when its plan waits. A Lead has
no **Idle** word: one at rest with nothing open reads **Done**, at every level.
A message to it reopens it.

1. `leadStopOf` (`packages/core/src/auto/leadStopOf.ts`) picks only the stop and
   its reason, from the phase, the Lead's own turn, a live child, a waiting plan,
   a project ask, an open ask and the limit. Core never imports `NAMES`.
2. `runStateOf` (`packages/core/src/run-state/`) turns the stop into one of five
   run states: queued, running, needs you, stopped and over. A stopped Lead is
   over once a later run replaced it. `sessionStateOf` is the worst state of the
   runs of a session.
3. `leadStopWordOf` (`features/session/leadStopWordOf.ts`) is the one desktop
   function that turns the stop into a word.
4. `autoTreeWordOf` calls all three for every reader: `LeadHeaderWord`,
   `sessionRunsOf`, `workRowsOf`, `boardInputsOf`, `autoTreeStatesOf` (sidebar and
   Needs you), the dock, the glance, `runHistoryState` and the phone. Its
   `isEnded` is required: every reader passes the fact from `endedRunIdsOf`, so a
   Lead that failed or stopped and was replaced reads **Done** everywhere.
   `isRunAsking` is required too (`isRunAskingOf`): an agent held on a permission, or an open
   question of the Lead or of its agents. With what `leadAsksOf` lists (a push, a pull
   request, a next step, a merged branch) it makes every reader say **Needs you**, also while
   other agents go on. The sidebar counts a permission and a question under their own reasons.
   On the phone the word and Stop are two facts: `canStop` stays while an agent of the run
   works (`scopeAgentStateOf`, `isLeadAtWorkOf`).

A Lead at rest with an open ask reads **Needs you**, and its glance says **The
Lead asks**.

An ask, the limit and a failed turn are the reason beside **Needs you**; Stopping
reads **Stopped** with reason `stopping`. `leadStopReaders.test.tsx` checks every
word in every reader, and `runStateReaders.test.ts` walks every reader over one
table of runs.

## The workspace read

The ⌘K Lead rows read every Lead of a workspace across its open sessions.

- `listAutoWorkTreesOfWorkspace` (`packages/db/src/queries/auto-work-trees.ts`)
  returns each tree with its session goal and the branches its run worked on:
  the Lead's own recorded branch and project (its mount only when it recorded
  none, so a forgotten worktree keeps its branch) and the branch and project
  each delegation of any generation recorded in its target, then those of its
  child agent, then its mount, so a forgotten or moved worktree changes nothing.
  Each branch is ordered by its own first use. Its
  `projectId` is the project of the first of them. The tree's
  `primary_mount_id` is a routing default and is never read, so a later
  generation keeps the branches of the earlier ones.
- The `work` slice (`store/slices/work/`) loads each session through
  `readAutoTreeViews`, the view the Lead page reads.
- `loadWorkLeads({ workspaceId })` keeps only the latest read and drops one for a
  workspace the window left. A failed read keeps the old rows until the next
  poll.

`workRowsOf` (`features/work/workRowsOf.ts`) owns every number: one row per Lead,
the word from `autoTreeWordOf`, the asks from `leadAsksOf`, agents running and
spend from the view. A Stopped Lead is not open.
