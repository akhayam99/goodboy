# The Lead chat

> **Read this when** you change the conversation page of a Lead: its head row,
> the limit setting, the dock with its plan line and live row, the rows of
> agents, the composer, or the Lead's row in the Overview. **Not for** how a
> child shows ([children.md](children.md)), the frame
> ([lead-page.md](lead-page.md)) or the messages themselves
> ([messages.md](messages.md)).

## What the screens read

The screens read the registry through the `auto-view` slice (`loadAutoTrees`).
`useAutoTrees` polls while a session has a live Auto agent or an unfinished
tree, through one shared poll per session (`startSharedPoll` in
`features/auto/useAutoTrees/sharedPoll.ts`): every 2 seconds, every 10 while the
window is hidden. Nothing pushes tree changes to a window yet.

## The Overview row

A tree is one row: the state word and the cost of the whole tree. The word
follows the phase: **Deciding what to do**, **Starting agents**, **Waiting for
Implementer and Tester**, **Needs you**, **Reading the results**, **Failed**,
**Stopping**, **Stopped by you**, **Done**. Children live in the
chat, not the Overview.

### Finishing

Only with the Close the work row at Lead (never set by a preset) does an
accepted `finish` settle the turn in the stored phase `finished`, in the same
guarded write (`settleAutoTurn`, `readIsLeadClosing`). At You, the default, the
tree rests, and a tree resting after its agents settled (phase `done`) reads
**Done**.

**Mark done** (`agent.done`, `markLeadDone`, undoable) moves a resting tree to
`finished` (m231) through `moveRestingAutoTree`: one write that needs a resting
phase, no stop, no running turn and no open delegation, else "The Lead is working
again. Mark it finished once it rests." A finished tree is left out of recovery;
a message reopens it to **Deciding**.

## The page

The head is the one page head every session page shares (`SessionPageHead`): the
back button on its own row, then two rows and never more. Row one is the run title and, at the right,
**Chat** and **Agents** and a `⋯` menu (`LeadHeadTail`): no Stop and no cost, which
live in the message box. Row two is one quiet line of plain text (`AgentPageHead`,
`SessionHeadMeta`): the state dot and word, the clock while it runs
(`leadClockStartOf`), the model, then
the ticket and the name of the session (`headPlaceOf`).

The title stays on one line, cut with the whole text on hover, so a head is as tall
with a title of 200 characters as with a short one. The quiet line gives up its facts
by the width of the pane, never of the window: the place under 896px, the clock under
672px, "on provider" on an agent page under 512px. The state and the model never go.
Until the runs are read the state is a skeleton (`LeadHeadState`).

- The back button names the page you came from, else the Overview
  ([session-rail.md](../navigation/session-rail.md#the-back-button)). Back from an
  agent returns to the card that opened it (`useLeadCardReturn`).
  The run title shows once, in the title row, and whole on hover.
- The run title is the first line of the ask (`autoRootTitleOf`), carried by the
  tree view (`AutoTreeView.rootAsk`, `readFirstUserText`) so no transcript loads:
  the root's first `operator_text`, else its first `user_text` not marked
  `deliveredBy: 'auto'`, then the transcript brief, then `agentHeadingOf`. A
  double click renames it.
- The Runs tab is the list of runs. The head holds no switch between them.
- A run started from review comments draws `CommentRunOriginLine` first in the page
  body, above the steps. The head holds no button on its quiet line.
- The state word is `LeadHeaderWord`. The agent count and the plan name are not in
  the head; the Runs rows say them.
- The spend chip (`LeadSpendChip`, named "Spent $98.84 of $100.00") is the first thing
  right of the level in the composer toolbar, drawn by `ComposerSpend` on every page
  with a message box: a Lead and the agents it started show the Lead's chip, any other
  agent its own spend with the session limit (`SessionLimitSetting`). It is the only
  limit control of a Lead. It reads the facts of the limit (`spentOfLimitTextOf`, the
  function its popover reads too), so it only grows, and turns to the warning tone near
  the limit and the danger tone at it (`leadSpendToneOf`). Until the spend is read it is
  a skeleton, never an amount.
- Its popover, **Spend**, reads top down: `leadLimitFiguresOf` (spent of the limit,
  left, reserved for the running turn, this request, turns), then the Lead with its
  share and the three costliest agents with the rest folded into "n more"
  (`leadSpendRowsOf`, this request only), then, on a Lead with a limit, how many turns
  have no price (`CoverageNotice`), then the raise steps
  (`LeadBudgetRaiseForm`) and the **Change limit** form (`LeadLimitForm`). A share
  above a quarter on a request above 0.50 USD reads in the warning tone.
- The box is the text and one row of settings, at one height in every state. What needs an
  answer, what stopped, what runs and what waits to be read are in the chat.
- Its one round button (`SendControl`) is **Stop** while the run is live and the box is empty,
  and **Send** as soon as there is text. Enter queues, ⌘Enter sends now, and while a
  permission of this agent waits the button reads **Send and deny**.
- Under 512px the box leaves out the number of the level, the limit after the amount and the
  effort. Their full words stay in the names a screen reader gets.
- The menu holds **Reply length** first (`LeadReplyLength`, `useLeadReplyLength`,
  one write of `setAgentVerbosity` for this Lead that keeps the latest pick and,
  on a failure, keeps the old length and says why), then **Rename** and **Mark
  finished** while Auto rests and its turn is not running. Steps open from a
  turn's summary line. The **Agents** view has no message box, and the box shows Send over Stop once there is text, so the menu always
  holds **Stop run** while the run is live (`leadStopEntryOf`, the stop of the box), and a
  stop that fails says why above the graph.
- The level chip (`LevelSetting`) sits in the composer toolbar; ⌘⇧P opens it
  ([permissions.md](permissions.md#the-level-chip)).
- The tree of what Auto spawned is on the Lead page
  ([lead-page.md](lead-page.md#the-lead-page)). Every state word comes from one
  map (`autoTreeWordOf` for Auto, `delegationCardOf` for a child).

### The state word

The Lead page and an agent page draw no settings line. Their page head holds the
state first on the quiet line under the title (`AgentHeadState`, `LeadHeadState`,
`useAgentGlance`), built by `agentGlanceOf` through `glanceOf`.

- The permission picker is always mounted in the composer, so an open event
  (`goodboy:open-permission-picker`) opens its popover. The Lead's limit opens
  from the spend chip beside it (`autoLimitOpenEvent`), which is mounted with it.
- A Lead edit card is two lines in one column: the file name first, its folder cut with the full path in a tooltip, the `+n -n` counts and the actions that never shrink, then the short hash, the state word, the summary and the branch (`LeadEditCard`, `leadEditPathOf`). Replies carry no left padding, so text, cards and the trace share one edge.
- A turn whose rows hold no text and no card of its own draws no footer (`bodylessUsageKeysOf`). A running agent's bar stops at 90 percent until its state is done (`agentRunFractionOf`).
- The dock and the tail say the sentence, and both read one glance
  (`useConversationGlance`, `conversationAskOf`), so word and sentence never
  disagree.

### The agents of a turn

Every agent the Lead starts between two messages of yours is one group of rows (`AutoTurnCard`, frame
`AgentsGroup`), with no border: in the chat a card means that we need you. An answer to a question of the Lead counts as a
message (`askTimesOf`), so what it started stands under the question. The trace
below draws the same group and the same row (`AgentRow`, `AgentRowFrame`,
`AgentRowHead`, `AgentRowNews`, `AgentRowNode`), so the two cannot drift.

- The head (`AgentsGroupHead`) holds the noun of the work, the projects and the
  progress: **Build**, "in payments-api and notify-relay", "1 of 4 done"
  (`autoCardHeadOf`, `groupFactsOf`, `agentsCardProgressOf`). One agent alone has no
  head, because its row says it all.
- A row is two lines. Line one is the role with its number, the task, the provider glyph
  with the model (`AgentsCardModel`, `agentModelOf`) and the time. Line two is news
  (`agentNewsOf`), and it is never empty: a state is always said in words too.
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

- An agent that works in the browser lists its steps under line two (`BrowserSteps`,
  rows from `stepRowsOf`, words from `overStepTextOf` and `stepActOf`). Line two then
  says only "Working on acme.test" (`lendPlaceTextOf`), so an act is not written twice.
  At a sign in page the row waits for you, and without the tab line two is the live tool.
  The last five steps show and older ones fold (`stepFoldOf`), but the last failed one
  stays. Reads in a row are one step. The present step is `lend.now`, and between two acts
  it says "Thinking". A question on the page is the last step, with its answers
  (`BrowserStepAsk`), and the row then waits for you. **Stop** sits at the end of line two
  while the turn runs (`useBrowserStop`).
- A press the page didn't answer may have landed, so it is never "Couldn't press"
  (`isUnsureStepOf`).
- When the delegation rests, the steps are one line that opens again
  (`closedStepsLineOf`). An agent with no step kept has no list. The page of the agent
  draws the same component (`AgentPageSteps`).
- A step is the turn event `browser_step`, read only by `listBrowserSteps` into
  `browserSteps` (`browser-steps` slice). Its names are text of a web page, so the
  readers of transcripts drop it (`transcriptEventOf`) and it never reaches a model.
  It belongs to the agent of its run (`agentOfAutoRun`), and to the one that holds the
  tab only when the run is unknown.
- After the news come a push or a pull request (`agentRowFactLinesOf`), a link for each
  artifact (`AgentArtifactLink`; a plan has its own line in the chat) and
  the count of tries.
- The live phrase reads the last 60 events of the agent's transcript, else the live work
  this session loaded (`sessionLiveWork`), and re-renders a row only when the words
  change (`useAgentLive`).
- A row names its project only when the head doesn't: over three projects in one group,
  or one agent alone in a run with more than one project.
- **2nd try** counts the providers that gave up (`routing.failovers`, written by
  `launchFailover`) and the failed agents this one replaced (`agentTriesOf`). A click
  opens the reason of each under the row, with the way to a replaced agent. A replaced
  agent has no row of its own while the one that took over is in the same group
  (`groupTriesOf`).
- The ring (`agentRingOf`, the `Ring` primitive of `packages/ui`) is the state: running
  fills with its time over the expected time (`agentRunFractionOf`, never past 90%) or
  turns a short arc, still under reduced motion; done, needs you, failed and stopped are
  a full ring in their tone; a waiting agent has a dashed node.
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
- Under 480px of group width (a container rule, not the window) the task goes under the
  name, and the model and the projects go away.
- A row that appears after the group was first drawn fades in (`animate-fade-in`),
  and the node of an agent that settles pops in (`mark-pop`). `useRowArrivals`
  remembers the rows of the first draw, so nothing moves on load.
- A turn sits where the Lead launched its first agent: before the first message
  sent after it, never moved by a join or a poll. A new group starts only after
  your next message (`turnAgentsOf`).
- The text Auto built for its Lead is never drawn. It also starts a turn of its own in the conversation (`conversationRows`), so a message the Lead already wrote stays when its next turn runs or uses a tool.

#### The fold of a group

A group that is over folds into one line that says what was done, not who: **Built and
checked it**, "4 agents · 19m" (`past` of `autoCardHeadOf`, `groupDetailOf`). The words
come from the roles, never from a model.

- It folds only when every row is done or stopped and no push waits or failed
  (`isGroupFoldableOf`). A failed agent keeps its group whole.
- It never folds in view. `useGroupFold` waits until the whole group is above the top of
  the chat and the scroll has rested for 180 ms, so the shift lands in one frame with
  `useScrollAnchor` and the line you read stays where it is.
- On opening an old run every group that is over starts folded but the last
  (`isLatest`). A group you open stays open in that window. Back from an agent opens the
  group that holds it (`leadCard`).
- The short messages the Lead writes between its spawns in one turn show inside the
  opened fold and nowhere else (`AutoCardLead`; a message is
  short when `isFoldableLeadText` says so: at most 280 characters, no question
  and no word of a blocker or a request to you, such as denied, failed, cannot or
  please). The Lead's last message
  of the turn and every longer message or question stay in the chat, whole. A
  message that was once the last of its turn and showed on its own never folds
  later (`usePlacedRows` remembers it, `lastLeadKeysOf`), so a reply you read
  does not vanish when a newer one arrives. The
  group asks for them with `claimsLead`, and `claimedLeadLinesOf` gives it the
  messages between your two messages, in the same pass as the replies.

### The comment quote

A Lead that started from review comments (`sourceKind: 'comment_run'`) opens its
chat with the comments quoted once (`useCommentRunQuote`, `CommentRunQuote`), above
the first message of the run. The app draws it, the model does not: the
instruction the Lead gets (`commentRunQuoteOf`) says the chat already shows the
comments, so the Lead does not paste them again.

- One box holds every comment. Each shows the author (**Your note** for a local
  note), the file and line, **Resolved on GitHub** once the host says so, and the
  body through `CommentBody`: boilerplate lines such as severity tags and bot
  footers are dropped (`commentBodyOf`, the rules of `commentPreviewOf`),
  markdown is rendered, and the body is clamped to three lines for one comment
  and two for several, with **Show more**.
- The insertion key is the agent, so the quote shows once per run. A resume, or
  any later message, never draws it again. A comment the branch has not loaded
  is left out, and a run with none loaded draws no quote.
- `parseInline` takes a backslash before a mark as that mark (`\(` reads `(`) and
  trims one space on each side of a code span, as CommonMark does, for every
  comment and chat message. A fenced block keeps its backslashes.

### The trace

A chain or a plan is one group (`AutoTrace`) in place of the turn groups, one per
workflow (`traceSegmentsOf`). The step ids are stamped by the Lead plan
(`request.step`, as `7a`; `request.planRevision` and `request.planChange` on a
plan's agents). The trace numbers nothing itself.

- A plan lists every plan step: a step with no agent yet is a waiting
  line. A chain has only the steps
  its agents carry. An agent with no step joins a plan as an unnumbered node only
  while the plan is open: a step still runs or waits, and no message of yours
  came after the plan rested. A chain ends at each message you write
  and at each answer you give the Lead, so the
  message you write after a Stop starts a new chain; the Stop itself splits
  nothing, and a note the app wrote itself never ends a chain. A continue stays in the
  chain of the agent it continues, at any depth. A single agent ask is a turn group.
- It draws the head and the rows of a turn group. The head counts steps, "1 of 3 done, 1
  failed" (`traceHeadOf`, `traceCountsOf`): one that needs you, failed or was stopped
  has its own number (`traceProgressStateOf`). A plan with no agent
  yet reads "starting" only once it is approved or the level is run
  (`isAutoPlanStartedOf`); while you ask for changes or a revision failed it
  still reads "waiting for approval" (`traceFactsOf`).
- A
  waiting step says **After the Implementer** or **After step 2** only when the stored step order
  has an unfinished earlier step (`traceWaitsForOf`), otherwise **Not started**.
  Agents of the same step run side by side and no order is invented.
- A changed `planChange` is one Lead line. No step number shows anywhere in the chat: the
  order of the rows is the order of the steps. Each row opens its agent ([children.md](children.md)) with a visible focus ring and the same menu.
- More than three waiting steps show the next one, then one faint line, **5 more steps**.
  Past five agents a run of done steps is one line, **6 agents done** (`traceFoldOf`,
  `TraceFold`). A not ok folds with them
  once a later step finished after it settled. An agent whose push still asks or failed
  never folds. The open state lives in the window only.
- The whole group folds as a turn group does, once every step ran and ended well or was
  stopped.
- The trace sits where its first agent's batch was launched, as the turn groups do
  (`traceInsertionOf`).
- **Open plan** (once there is a plan) and **Notes** are in the menu of the head
  (`leadPlaceEntriesOf`), and the images of the chat in the plus menu (`LeadImageList`).
  Under 512px the switch between Chat and Agents folds into that menu (`runViewEntriesOf`).

## Decisions

Everything that asks the person has one shape, in `features/decisions`.

- `DecisionAsk` is the open card: who asks, the question, the answers, one filled
  verb. A yes or no has buttons, a choice has numbered rows and marks the preset one.
- `DecisionListContext` says which decision is open and how many wait. The others are
  one line each at their own place (`DecisionWaiting`), and a click opens that one.
- `DecisionLine` is what an answer folds to, and what a decision that is on hold or
  gone says.
- Pushes that wait in one group are one card and one entry (`waitingPushesOf`,
  `pushDecisionIdOf`). The pill over the box names only a question of an agent outside this
  run (`decisionIds`).
- `leadDecisionsOf` lists what the Lead asks: a merged branch, nothing started, a block with
  Retry, a held run, the limit, the plan, the next step, a project, a grant, a push.
  `useAskDecisions` adds the permissions and the questions of the Lead, of its agents and of
  the helpers of an agent. `useDecisionRows` orders them (what stops the whole run first, then the
  oldest; a retry comes right after the last ask of an agent, because that answer lets the
  work go on), opens one and places each at the time it was asked. That one list gives the card,
  the `1 of 2` and the count of the line over the box.
- A next step waits behind a plan that waits. One that revises the plan is the one
  decision, because the plan is on hold then.
- When a decision leaves the list, its line stays where it was, with the answer given in
  this window (`DecisionPast`). One that went away by itself, because the run went on or
  another window answered, leaves no line.
  The plan, a question and a permission keep a line of their own, from what is stored.
- A decision shows while the transcript still loads, and when it could not be read. Being
  sent to a question from another page opens that one, though an older ask waits.
- A new decision is read aloud once (`sayDecision`): who asks, the question, how many
  choices, how many wait. `useNeedsYouAnnouncement` leaves the open run to it.
- The keys live in one place, the decision desk (`createDecisionDesk`, rules in
  `decisionKeyActionOf`). They work only with an empty box, and only after the card
  has been in view for 800 ms (`DECISION_KEYS_AFTER_MS`), counted again when another
  decision takes its place. A number marks a row. Enter sends the mark, or the one main
  verb. Esc takes the mark away and never says no: it is a layer of the shared Esc stack,
  so a run is not armed to stop by the same press. A number followed by a letter becomes
  the start of the message.
- A push, a pull request, a deletion and money pass `isKeyAllowed={false}`: Enter never
  answers them and their button shows no key.
- An answer gives the focus back to the box, with no scroll.

### Under the agent that asks

A permission, a question or a push of an agent opens in the row of that agent
(`AgentAsks`, `PublishPushAsk`, `look="row"`), and the row says **Waits for your answer**.
The list keeps its entry with an empty node, so the count and the order stay one.

- `askOwnersOf` says which row draws the asks of an agent: its latest delegation, unless a
  later try took over. `useAskDecisions` and the rows read the same map, so an ask is drawn
  once, and an ask with no row, such as one of an adopted agent, goes to the end of the chat.
- A helper asks in the row of the agent that started it (`agentRunIdsOf`). The card names the
  helper, and **Open agent** goes to its page.
- An answer folds to one line in the row while the agent works (`AnsweredPermission` reads
  the stored decision, `AnsweredQuestion` the stored answer). Once the agent is done the row
  is two lines again, and its own page keeps the record.
- An agent that still asks keeps its group whole and its step out of a fold
  (`useAskingAgentIds`).
- Pushes that wait together in one group are one card at the end of the group
  (`publishSlotsOf`). One push alone sits under its agent, and so does its result.
- The page of the agent draws the same cards at the end of its chat, its push too
  (`AgentPush`). There the end line of the child (`AutoChildEnd`) doesn't repeat that it
  waits.

### The line over the box

When the open decision is out of view, one line floats over the box (`DecisionHook`, as
wide as the box): what is needed, how many more wait, and an arrow up or down. A click
scrolls the card to the middle and puts the focus on it. It takes the place of **Scroll to
latest** while it shows, and it moves neither the text nor the box.

- `useDecisionOffscreen` measures the card the desk holds, on a scroll and when the chat
  or the card changes size. `isDecisionInView` is the rule: the question and the buttons
  must both show. A card taller than the view counts while its buttons show.
- The same measure starts the 800 ms of the keys, so Enter never answers a card nobody
  sees.

## The plan in the chat

`planInsertionsOf` places one item per plan, where its Planner finished
(`planAskedAtOf`, `placedBeforeOf`), under the reply of the Lead that presents it: the
delivery that carries the results lets it pass once (`isAnnouncedIn`, `insertionQueueOf`).
So the reply to your approval always comes after the line that says you approved.
`dockPlanOf` decides its state; the glance, the placeholder and the retry targets read it
too. It keeps its place through every state. A step that the version before did not have like
that is marked **New** or **Changed** (`usePlanStepMarks`, `planStepMarksOf`); a failed read
marks nothing.

| State    | Item                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Waits    | The card **Approve the plan?** (**Approve plan 2?** from the second version): the steps, **Approve and build**, **Read the plan**                                  |
| On hold  | The line "Plan 1 is on hold. The Lead reads your message", "The next step changes it", or "The Planner works on plan 2"; no Approve until then (`sentAboutPlanOf`) |
| Failed   | The card **Plan 2 failed. Try again?** with the reason, **Retry plan 2**, **Keep plan 1**                                                                          |
| Drop     | The card **Drop the plan?** with the reason of the Lead, **Approve and build**, **Drop plan 1**, no key                                                            |
| Approved | The line "You approved the plan", which opens the steps, and **Read**                                                                                              |
| Replaced | The line "Plan 1 replaced by plan 2", at the place of the old version                                                                                              |
| Level 4+ | Nothing. The plan is consumed, and `LeadSteps` counts its steps                                                                                                    |

A plan page at that level shows the badge "No approval needed" and no **Approve** or **Ask for changes** button (`AutoPlanToolbar`); the Lead starts the Build on its own.

- There is no button to ask for changes in the chat. What you write while the plan waits is
  the change, and the old plan can't be approved until the Lead has read it. If the Lead
  only answers, the card comes back.
- The card uses `useAutoPlanApproval`, like the plan view, and tells the Auto root. The
  label is `AUTO_PLAN_APPROVE_LABEL` in both.
- Approval saved but Auto not told: the plan view and the chat offer **Resend
  approval**, which sends "Approved plan v1." again. That message is never a bubble: the
  tail insertion or a group of agents claims it (`claimsReply`), and the line of the plan says it.
- A discarded or superseded plan never asks; used and no approval are not asks.
- A planner delegated after a waiting plan replaces it (`planLineOf`). An open revise, even
  one that waits for its next step, puts the plan on hold (`dockPlanOf`); the owner who
  still wants plan 1 approves it from the plan view (`AutoPlanToolbar`). A planner still at
  `awaiting_confirm` does not replace it.
- A plan card in the chat that was delivered before a newer version says
  "Replaced by v3. Open it" and opens the latest version, whose Approve works.
  It never offers a dead Approve (`replacedBy` in `artifactLinksOf`).
- **Keep plan 1** stores `request.keptBase` (`keepAutoPlanBase`, refused once v1
  is not current); only then does v1 ask again. A late failure or change for an
  older version says nothing.
- Comments you did not send ask first: **Send your 2 comments on the plan?** with **Send to
  planner**. **Approve anyway** and **Discard your comments** are in its menu
  (`PlanCommentsDecision`, rule from `planPrimaryOf`); Discard asks first inside the menu
  and names a failure.

### The live row

While the Lead itself works, one live row sits under the last message of the chat
(`AutoLiveRowView`, placed by `useAutoLiveRow` as a tail insertion). It says
the most specific live fact and changes as the Lead works: what the Lead's tool
does (**Reading checkout.ts**, **Running pnpm test**), else **Thinking** or
**Writing the answer**, else what the phase is (**Deciding what to do next**,
**Starting agents**, **The Lead is
reading the results**, a refused hand over in the user voice). The clock is in the head.
The row goes
away when the next message lands, when the tree rests, stops, waits at the limit
or fails, and it asks nothing.

- While agents run there is no live row: their rows are the live part
  (`areAgentRowsLiveOf`). The one exception is an agent whose row sits above your last
  message, because the Lead sent it more work. Then the end of the chat says
  **Waiting for Implementer**, so it never looks idle.
- The text comes from `autoLiveRowOf`: the tool and thinking phrases from
  `workingPhraseOf` and `livePhraseOf`, the phase phrases from `waitingTextOf`.
  No second phrase mapper.
- The status is said once, here. `autoDockStopOf` returns an empty sentence for a Lead, so
  the tail of the chat (`ConversationTail`) adds no second one.
- Stop is one button for the Lead and its agents (`autoDockStopOf`), in the box and in the
  menu of the head. Esc twice presses it, with **Esc again to stop** beside the button.
- Stop shows whenever a delegation is open, a plan that waits for approval and a
  blocked tree included (`openDelegationCountOf`). A tree stopped while the root
  was idle reads **Stopped by you** (`AutoDockLive`).
- The row follows the end of the chat while the chat is scrolled to the bottom
  (`useScrollPin` watches the content size).
- An agent on its own page says its live phrase in the same place (`ConversationLiveRow`),
  and its end line (`AutoChildEnd`) stays quiet meanwhile, so the page says once that it runs.

### The end of the chat

`ConversationTail` draws what is about this moment into a slot after the last message
(`data-chat-tail`, a portal from the composer, so typing never renders the transcript): the
branches with changes once the run is over, a failure with its Retry, a stopped answer, what
the agent waits for, the live row, and the messages the Lead has not read.

- `AgentDockChanges` is one line: the row of the branch when there is one, else "9 files
  changed in 2 projects", which opens the branches. Conflicts are said first.
- `QueuedBubbles` draws a waiting message as a grey bubble with its state, **Send now**,
  **Edit** and **Remove**. One that was not delivered says why, with **Retry**.

### The state

What runs is said once, in the rows of the agents or in the live row of the Lead (phrases
from `autoTreeLive`). What stops the run is a card in the chat: the limit (`LeadLimit`,
[limits.md](limits.md#at-the-limit)), which names the agents still running when there are
any, and a block with **Retry** (`LeadRetry`). A block caused by two refused hand overs asks
**No agent could start. Try again?** with one line per reason and **Retry the request**. The
steps of the failed turn open from the **N steps** line of the chat, in the Tool calls drawer.

- Only `deciding` reads **Deciding what to do next**. A resting tree
  (`answering`, `done`, `finished`) draws no tail and no Stop.
- A failed Stop or Retry says why in the chat, never only in the notifications.
- While Auto's turn runs, the live row speaks with the tool or thinking phrase.
  No separate strip lists running children.

## The composer

"Message the Lead" at rest and while the Lead waits, or "Message the Lead, or say what to
change" while a plan waits, with **Ask first** like any agent composer. The composer of
Auto and its children hides the session's permission mode picker: a tree member
runs with its role's access. The Lead shows it only while a chosen mode is
stricter than its level ([permissions.md](permissions.md#the-mode-a-person-chose-wins-when-it-is-stricter)). The composer toolbar holds the level chip and the
permission chips ([permissions.md](permissions.md#the-level-chip)); the limit
setting holds the limit ([limits.md](limits.md)).
