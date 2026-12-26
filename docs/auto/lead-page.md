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
[branch-work.md](../navigation/branch-work.md#work).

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
for `RunGraph`: every agent of the run as a numbered row on the `RunSpine`, newest
on top, built by `runGraphOf` and `agentEventsOf`, in the same column as the chat
(`PageColumn width="measure"`). A row reads like a row of the chat, with the same head
(`AgentRowHead`) and the same mark (`AgentRowNode`): role, number, task, model and time
on line one, what came out on line two (`rowSentenceOf`, `RunRowFacts`). The ring and the
state word take one colour, `rowToneOf` over `WORK_STATE_TONE`: a refused agent and a
verdict of not ok are red, never under green. A role the app doesn't know draws as the
Generalist (`rowKindOf`). A helper hangs on the line of its top agent when both ran in the
same request (`laneParentKeyOf`). A click opens the `AgentStory` under the row, in place;
the row that waits on you carries **Answer**, which goes through `openQuestion`. A finished
request of five agents or more folds into one row, which names its roles and counts its
states; a smaller one shows its agents. The scene `run-graph-old` holds the shape of an old
run, and `scripts/validateScenesRunGraph.mjs` measures the column and the line in it. The head meta shows
requests, agents, spend (`spentOfLimitTextOf`) and the **Starts in** chip.

An agent has one address everywhere: its role and its graph number, "Reviewer
4.1" (`agentAddressOf`). The chat card, Activity and the title of the agent page read it
from the same graph. A link to a story is `Focus.runView.storyAgentId`
(`openAgentStory`): it opens the run's Agents view, unfolds the request that
holds the row and opens the story, and Back and reload restore it. An agent the
graph no longer holds opens the view with no story. The Lead prompt keeps its
own role ordinal (`autoChildLabelsOf`), so the text Auto reads does not change. Each agent is a
line in the chat; a click or Enter on it opens that agent's page, and the selection
is the address, so reload, Back and Forward restore it. A queued note shows in the
composer tray, with its own Edit and Remove.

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
