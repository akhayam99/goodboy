# Agents in the Lead chat

> **Read this when** you change the rows of the agents in the Lead chat: what a
> row says, its ring, its tries, when a group folds, or the trace of a plan or a
> chain. **Not for** the name, the page or the result of one agent
> ([children.md](../children.md)) or what an agent asks
> ([decisions.md](decisions.md#under-the-agent-that-asks)).

## The agents of a turn

Every agent the Lead starts between two messages of yours is one group of rows
(`AutoTurnCard`, frame `AgentsGroup`), with no border: in the chat a card means
that we need you. An answer to a question of the Lead counts as a message
(`askTimesOf`), so what it started stands under the question. The trace below
draws the same group and the same row (`AgentRow`, `AgentRowFrame`,
`AgentRowHead`, `AgentRowNews`, `AgentRowNode`), so the two cannot drift.

- The head (`AgentsGroupHead`) holds the noun of the work, the projects and the
  progress: **Build**, "in payments-api and notify-relay", "1 of 4 done"
  (`autoCardHeadOf`, `groupFactsOf`, `agentsCardProgressOf`). One agent alone
  has no head, because its row says it all.
- A row is two lines. Line one is the role with its number, the task, the
  provider glyph with the model (`AgentsCardModel`, `agentModelOf`) and the
  time. Line two is news (`agentNewsOf`), and it is never empty: a state is
  always said in words too.
- A waiting agent is one faint line, with what it waits for at the right.
- Cost, commits and green checks are on the page of the agent, not on its row.

What line two says:

| State                 | Line two                                                                                                   |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| Running               | The live tool (`agentLivePhraseOf`, the words of `workingPhraseOf`), or the last act in the browser        |
| Running, sent work    | "New work: ..." until its first tool runs (`moreWorkOf`)                                                   |
| Running, with helpers | The same, then "with 2 helpers"                                                                            |
| Done                  | What it said. Red checks come first, with their names                                                      |
| Failed at rest        | "Failed: " and the reason, with **Retry** at the right (`useAgentRetry`), never while the Lead's turn runs |
| Failed, Lead at work  | The reason, then "The Lead is on it." and no button                                                        |
| Stopped or closed     | Who stopped it, or `closedSentenceOf`                                                                      |

- An agent that works in the browser lists its steps under line two
  (`BrowserSteps`, rows from `stepRowsOf`, words from `overStepTextOf` and
  `stepActOf`). Line two then says only "Working on acme.test"
  (`lendPlaceTextOf`), so an act is not written twice. At a sign in page the row
  waits for you, and without the tab line two is the live tool. The last five
  steps show and older ones fold (`stepFoldOf`), but the last failed one stays.
  Reads in a row are one step. The present step is `lend.now`, and between two
  acts it says "Thinking". A question on the page is the last step, with its
  answers (`BrowserStepAsk`), and the row then waits for you. **Stop** sits at
  the end of line two while the turn runs (`useBrowserStop`).
- A press the page didn't answer may have landed, so it is never "Couldn't press"
  (`isUnsureStepOf`).
- When the delegation rests, the steps are one line that opens again
  (`closedStepsLineOf`). An agent with no step kept has no list. The page of the
  agent draws the same component (`AgentPageSteps`).
- A step is the turn event `browser_step`, read only by `listBrowserSteps` into
  `browserSteps` (`browser-steps` slice). Its names are text of a web page, so
  the readers of transcripts drop it (`transcriptEventOf`) and it never reaches
  a model. It belongs to the agent of its run (`agentOfAutoRun`), and to the one
  that holds the tab only when the run is unknown.
- After the news come a push or a pull request (`agentRowFactLinesOf`), a link
  for each artifact (`AgentArtifactLink`; a plan has its own line in the chat)
  and the count of tries.
- The live phrase reads the last 60 events of the agent's transcript, else the
  live work this session loaded (`sessionLiveWork`), and re-renders a row only
  when the words change (`useAgentLive`).
- A row names its project only when the head doesn't: over three projects in one
  group, or one agent alone in a run with more than one project.
- **2nd try** counts the providers that gave up (`routing.failovers`, written by
  `launchFailover`) and the failed agents this one replaced (`agentTriesOf`). A
  click opens the reason of each under the row, with the way to a replaced
  agent. A replaced agent has no row of its own while the one that took over is
  in the same group (`groupTriesOf`).
- The ring (`agentRingOf`, the `Ring` primitive of `packages/ui`) is the state:
  running fills with its time over the expected time (`agentRunFractionOf`,
  never past 90%) or turns a short arc, still under reduced motion; done, needs
  you, failed and stopped are a full ring in their tone; a waiting agent has a
  dashed node.
- The provider and model read the agent's last measured turn span, the record of
  what ran, and only before any run exists the routing stored on the delegation.
  A record with no model shows the provider alone, and one with no provider
  shows nothing. Nothing is guessed from the role.
- The time is the active clock (`DelegationClock`). While the agent runs and
  the workspace has history for its role and model, it reads **1m 40s of ≈ 4m**
  (`workEstimateFor`, key from `agentEstimateKeyOf`); with no history it is the
  plain clock, never a guess, and a settled row keeps its final time.
- What an agent asks you sits in its text column, under line two (`AgentRowFrame`,
  `asks`), and takes the full width under 480px. So does its push.
- Under 480px of group width (a container rule, not the window) the task goes
  under the name, and the model and the projects go away.
- A row that appears after the group was first drawn fades in (`animate-fade-in`),
  and the node of an agent that settles pops in (`mark-pop`). `useRowArrivals`
  remembers the rows of the first draw, so nothing moves on load.
- A turn sits where the Lead launched its first agent: before the first message
  sent after it, never moved by a join or a poll. A new group starts only after
  your next message (`turnAgentsOf`).
- The text Auto built for its Lead is never drawn. It also starts a turn of its
  own in the conversation (`conversationRows`), so a message the Lead already
  wrote stays when its next turn runs or uses a tool.

### The fold of a group

A group that is over folds into one line that says what was done, not who:
**Built and checked it**, "4 agents · 19m" (`past` of `autoCardHeadOf`,
`groupDetailOf`). The words come from the roles, never from a model.

- It folds only when every row is done or stopped and no push waits or failed
  (`isGroupFoldableOf`). A failed agent keeps its group whole.
- It never folds in view. `useGroupFold` waits until the whole group is above
  the top of the chat and the scroll has rested for 180 ms, so the shift lands
  in one frame with `useScrollAnchor` and the line you read stays where it is.
- On opening an old run every group that is over starts folded but the last
  (`isLatest`). A group you open stays open in that window. Back from an agent
  opens the group that holds it (`leadCard`).
- The short messages the Lead writes between its spawns in one turn show inside
  the opened fold and nowhere else (`AutoCardLead`; a message is short when
  `isFoldableLeadText` says so: at most 280 characters, no question and no word
  of a blocker or a request to you, such as denied, failed, cannot or please).
  The Lead's last message of the turn and every longer message or question stay
  in the chat, whole. A message that was once the last of its turn and showed on
  its own never folds later (`usePlacedRows` remembers it, `lastLeadKeysOf`), so
  a reply you read does not vanish when a newer one arrives. The group asks for
  them with `claimsLead`, and `claimedLeadLinesOf` gives it the messages between
  your two messages, in the same pass as the replies.

## The trace

A chain or a plan is one group (`AutoTrace`) in place of the turn groups, one per
workflow (`traceSegmentsOf`). The step ids are stamped by the Lead plan
(`request.step`, as `7a`; `request.planRevision` and `request.planChange` on a
plan's agents). The trace numbers nothing itself.

- A plan lists every plan step: a step with no agent yet is a waiting line. A
  chain has only the steps its agents carry. An agent with no step joins a plan
  as an unnumbered node only while the plan is open: a step still runs or waits,
  and no message of yours came after the plan rested. A chain ends at each
  message you write and at each answer you give the Lead, so the message you
  write after a Stop starts a new chain; the Stop itself splits nothing, and a
  note the app wrote itself never ends a chain. A continue stays in the chain of
  the agent it continues, at any depth. A single agent ask is a turn group.
- It draws the head and the rows of a turn group. The head counts steps, "1 of 3
  done, 1 failed" (`traceHeadOf`, `traceCountsOf`): one that needs you, failed
  or was stopped has its own number (`traceProgressStateOf`). A plan with no
  agent yet reads "starting" only once it is approved or the level is run
  (`isAutoPlanStartedOf`); while you ask for changes or a revision failed it
  still reads "waiting for approval" (`traceFactsOf`).
- A waiting step says **After the Implementer** or **After step 2** only when
  the stored step order has an unfinished earlier step (`traceWaitsForOf`),
  otherwise **Not started**. Agents of the same step run side by side and no
  order is invented.
- A changed `planChange` is one Lead line. No step number shows anywhere in the
  chat: the order of the rows is the order of the steps. Each row opens its
  agent ([children.md](../children.md)) with a visible focus ring and the same
  menu.
- More than three waiting steps show the next one, then one faint line, **5 more
  steps**. Past five agents a run of done steps is one line, **6 agents done**
  (`traceFoldOf`, `TraceFold`). A not ok folds with them once a later step
  finished after it settled. An agent whose push still asks or failed never
  folds. The open state lives in the window only.
- The whole group folds as a turn group does, once every step ran and ended well
  or was stopped.
- The trace sits where its first agent's batch was launched, as the turn groups do
  (`traceInsertionOf`).
- **Open plan** (once there is a plan) and **Notes** are in the menu of the head
  (`leadPlaceEntriesOf`), and the images of the chat in the plus menu
  (`LeadImageList`). Under 512px the switch between Chat and Agents folds into
  that menu (`runViewEntriesOf`).
