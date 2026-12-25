# The Lead chat

> **Read this when** you change the conversation page of a Lead: its head row,
> the limit setting, the dock with its plan line and live row, the cards of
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

**Mark finished** (`agent.markAutoFinished`, undoable) moves a resting tree to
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
(`leadClockStartOf`, the start the live row of the chat counts from), the model, then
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
  (`leadSpendRowsOf`, this request only), then the raise steps
  (`LeadBudgetRaiseForm`) and the **Change limit** form (`LeadLimitForm`). A share
  above a quarter on a request above 0.50 USD reads in the warning tone.
- Near and at the limit one row above the text says it, with one **Raise**
  (`LeadBudgetNotice`): [limits.md](limits.md#a-low-budget). The next row holds
  **Open plan**, **See notes** and **Stop run** (`DockLiveLine`) and never wraps, so the
  box holds two such rows at most, at any width.
- The menu holds **Reply length** first (`LeadReplyLength`, `useLeadReplyLength`,
  one write of `setAgentVerbosity` for this Lead that keeps the latest pick and,
  on a failure, keeps the old length and says why), then **Rename** and **Mark
  finished** while Auto rests and its turn is not running. Steps open from a
  turn's summary line. The **Agents** view has no message box, so there the menu also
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

### Cards

Every agent the Lead starts in one turn is one agents card (`AutoTurnCard`, head
`autoCardHeadOf`). It shares its frame (`AgentsCardFrame`), its head
(`AgentsCardHeader`) and its row (`AgentRow`, `AgentRowFrame`, `AgentRowNode`)
with the trace below, so the two cannot drift. The head says the noun of the
work (**Plan**, **Build**, **Review**), the agent count, the provider glyphs of
the agents, once each (`AgentsCardProviders`), then the progress with
`agentsCardProgressOf` (**3 agents**, glyphs, **2 of 3 done**). The word of the head
reads the row states (`autoCardHeadOf` takes the `AgentRowState` list), so **Needs you**
never sits beside a card whose rows are all done, the active time and cost of the card
(`useAgentsTotal`) and, when several agents run, the word of the loudest child.
There is no strip: progress lives on each agent's node.

- Each row is a 28px round node with the role icon, then the text column
  (`AgentRow`, rows from `agentRowsOf`, one state from `agentRowStateOf`). Line 1
  is the role, the provider glyph and the model muted (`AgentsCardModel`,
  `agentModelOf`), then the state word, the clock and the cost. Line 2 is the
  task and line 3 the result, the reason or the ask (`agentRowFactOf`, at most
  two lines). A row opens its agent and keeps its menu, and the cost stays empty
  until it is at least a cent. One soft surface with 8px inside covers the whole
  row, node included, inset from the card border; hover and the linked row paint
  it once.
- The ring (`agentRingOf`, the `Ring` primitive of `packages/ui`) replaces the
  border of the node: a running agent with an estimate fills it with its time over
  the expected time (`agentRunFractionOf`, the number the clock shows, never past
  90%); a running agent with no estimate turns a short arc, still under reduced
  motion; needs you is a full warning ring and failed a full danger ring. A done,
  stopped or waiting agent keeps the plain node.
- The provider and model read the agent's last measured turn span, the record of
  what ran, and only before any run exists the routing stored on the delegation.
  A record with no model shows the provider alone, and one with no provider
  shows nothing. Nothing is guessed from the role.
- The rail joins only agents that are connected: an agent drawn right after the
  one it retries or fixes (`retryOf`) hangs on the same rail (`agentRailsOf`).
  Unrelated agents have no rail between them.
- Hovering or focusing a row lights it (`AgentsCardLinkContext`, held by the
  card). The light is a rounded surface inside the card's padding and never
  touches its border.
- The artifacts of an agent hang under its text, quiet: a chip with the kind and
  the title, and its source line in faint text under it (`AutoArtifactRow`).
  The **Pushed** lines and the push ask sit in the same text column
  (`PublishRunRow`).
- The time is the active clock (`DelegationClock`). While the agent runs and
  the workspace has history for its role and model, it reads **1m 40s of ≈ 4m**
  (`workEstimateFor`, key from `agentEstimateKeyOf`); with no history it is the
  plain clock, never a guess, and a settled row keeps its final time.
- A row that appears after the card was first drawn fades in (`animate-fade-in`),
  and the node of an agent that settles pops in (`mark-pop`). `useRowArrivals`
  remembers the rows of the first draw, so nothing moves on load. Under reduced
  motion the rows draw no class that animates.
- A settled card with more than six rows folds its done rows behind **Show n
  finished** (`agentsCardFoldOf`). A failed, stopped or waiting row stays open,
  and nothing folds while one agent still runs. The open state lives in the
  window only (`useState`).
- A turn sits where the Lead launched its first agent: before the first message
  sent after it, never moved by a join or a poll. A new card starts only after
  your next message (`turnAgentsOf`).
- Your plan approval is a quiet line at the head of the next card, **You ·
  Approved plan v1**, never a bubble: an insertion with `claimsReply` takes the
  replies `claimedRepliesOf` gives it, text from `approvedPlanReply`. A message
  you write stays a bubble.
- The short messages the Lead writes between its spawns in one turn fold into
  the card as one faint **Lead** line with a count (`AutoCardLead`, a message is
  short when `isFoldableLeadText` says so: at most 280 characters, no question
  and no word of a blocker or a request to you, such as denied, failed, cannot or
  please). The line expands on click and folds again. The Lead's last message
  of the turn and every longer message or question stay in the chat, whole. A
  message that was once the last of its turn and showed on its own never folds
  later (`usePlacedRows` remembers it, `lastLeadKeysOf`), so a reply you read
  does not vanish when a newer one arrives. The
  card asks for them with `claimsLead`, and `claimedLeadLinesOf` gives it the
  messages between your two messages, in the same pass as the replies.
- The text Auto built for its Lead is never drawn. It also starts a turn of its own in the conversation (`conversationRows`), so a message the Lead already wrote stays when its next turn runs or uses a tool.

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

A chain or a plan is one block (`AutoTrace`) in place of the cards, one per
workflow (`traceSegmentsOf`). The step ids are stamped by the Lead plan
(`request.step`, as `7a`; `request.planRevision` and `request.planChange` on a
plan's agents). The trace numbers nothing itself.

- A plan block lists every plan step: a step with no agent yet is a waiting
  line, so the head and **Now** read "step 7 of 10". A chain has only the steps
  its agents carry. An agent with no step joins a plan as an unnumbered node only
  while the plan is open: a step still runs or waits, and no message of yours
  came after the plan rested. A chain ends at each message you write, so the
  message you write after a Stop starts a new chain; the Stop itself splits
  nothing, and a note the app wrote itself never ends a chain. A continue stays in the
  chain of the agent it continues, at any depth. A single agent ask stays a
  card.
- The head names it (**Chain** or **Plan v2**) with the facts, such as "2 agents
  · 1 done · 1 running". The nodes carry the progress, so the head has no bar.
  **Done** shows only when the run rests
  (`isAutoTreeAtRestOf`) and every agent is ok or fixed. A plan with no agent
  yet reads "starting" only once it is approved or the level is run
  (`isAutoPlanStartedOf`); while you ask for changes or a revision failed it
  still reads "waiting for approval".
- The block is one card (`AutoTrace`) with a header and a vertical rail, drawn
  with the same frame, head and row as the agents card above. The
  header of a plan says **Plan** and **1 of 3 steps done** (and **1 failed**), the
  header of a chain **3 agents** and **1 of 3 done** (`traceHeadOf`, `traceCountsOf`),
  and the total time and cost at the right (`useAgentsTotal`). The step counter
  text is one function (`stepsCountTextOf`), also read by the finished glance
  (`autoStepCountsOf`). A step with no agent says **Waits for Implementer**,
  **Starts after step 2** or **Not started**, never a bare **Waiting**. Each agent is a 28px round node holding its
  role icon, 8px from its text (`AgentRow`, `AgentRowNode`). A done agent has a green border and
  rail, a running one its progress ring, a waiting one a dashed node with a clock icon (the plan stores no role, so none is guessed), a failed
  one a full danger ring, and needs you a full warning ring; stopped uses its own tone. The state
  word at the right always says it, so colour is never the only sign.
- Line 1 is the role (`text-ui text-strong`, the strongest text of the row), the muted provider glyph and model and the state word with its clock. Line 2
  is the task and wraps. Line 3 is the result, the reason or the ask, at most two lines, shown only
  when it exists; an artifact chip under it then shows no second sentence, and
  with no result the chip's own lead takes its place. A file path shortens to its file name (`shortPathsOf`). A
  waiting agent says **Waits for Implementer** only when the stored step order
  has an unfinished earlier step (`traceWaitsForOf`), otherwise **Waiting**.
  Agents of the same step run side by side and no order is invented.
- An agent's artifacts hang under its node as chips. A changed `planChange` is one Lead line. No step number shows anywhere in the chat: the rail carries the order. Each row opens its agent ([children.md](children.md)) with a visible focus ring and the same menu.
- Fold by state (`traceFoldOf`): up to 5 agents all stay open. Past 5, a run of
  done steps folds into one row, and later waiting steps into another. The
  running nodes, the next waiting step and a not ok stay open; a not ok folds
  once a later step finished after it settled. A finished run folds into one
  row. A row you open stays open in that window only (`useState`, never
  stored).
- The trace sits where its first agent's batch was launched, as the cards do
  (`traceInsertionOf`), and takes the plan approval line of its replies.
- While an agent runs, the strip above the composer holds only actions (`DockLiveLine`): **Stop run**, then **Open plan** (a settled plan, never at level 4 or 5) and **See notes** (notes changed) (`ConversationStop.extras`). Below 32rem of strip width (a container rule, not the window) two or more of them take a second line. It says no state text: that lives in the live row at the end of the chat. When nothing runs, **Notes updated** shows alone (`AutoDockNotes`). A plan that needs approval, a question and the next step keep their own block.

## Decisions

Everything that asks the person has one shape, in `features/decisions`.

- `DecisionAsk` is the open card: who asks, the question, the answers, one filled
  verb. A yes or no has buttons, a choice has numbered rows and marks the preset one.
- `DecisionListContext` says which decision is open and how many wait. The others are
  one line each at their own place (`DecisionWaiting`), and a click opens that one.
- `DecisionLine` is what an answer folds to, and what a decision that is on hold or
  gone says.
- The keys live in one place, the decision desk (`createDecisionDesk`, rules in
  `decisionKeyActionOf`). They work only with an empty box, and only after the card
  has been in view for 800 ms (`DECISION_KEYS_AFTER_MS`), counted again when another
  decision takes its place. A number marks a row. Enter sends the mark, or the one main
  verb. Esc takes the mark away and never says no. A number followed by a letter becomes
  the start of the message.
- A push, a pull request, a deletion and money pass `isKeyAllowed={false}`: Enter never
  answers them and their button shows no key.
- An answer gives the focus back to the box, with no scroll.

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

## The dock

The plan and Auto's state live in the **dock**, the top of the message box
(`ConversationDock`, filled by `AutoDock` and `AutoDockPlan`), never in the
transcript. A plan that waits always keeps its row and its **Approve**, beside an
open permission, question or next step; only the hold card replaces it. A project
ask waits behind a plan. A subagent's permission ask reaches the dock, oldest first, with `1 of 2`
and **Open Implementer**. Push, pull request and grant asks are in
[permissions.md](permissions.md#action-bar-asks).

### The plan line

`dockPlanOf` decides the line; the glance, the placeholder and the retry targets
read it too.

| State    | Line                                                                                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Waits    | "Plan v1 needs approval": **Approve and start Build** (the page's one primary), **Ask for changes** (opens the Auto page and focuses the composer), **Open plan**              |
| Updating | "Updating plan v1 to v2" with the planner's state and Open plan; no Approve in the dock, Ask for changes is disabled                                                           |
| Reading  | "Plan v1 waits. The Lead is reading your message." with Open plan; no Approve in the dock until the Lead's turn ends (`sentAboutPlanOf`)                                       |
| Failed   | "Plan v2 failed" with the reason, **Retry plan v2**, **Keep plan v1**                                                                                                          |
| Approved | "Plan v1 approved" with **Open plan**, artifact colour (`AUTO_STATE_TONE.artifact`), never green                                                                               |
| Used     | "Plan v1 used"                                                                                                                                                                 |
| Level 4+ | Nothing. The plan is consumed: no row, no **Open plan** chip, no pane (`AutoDock` passes `isSettledHidden`, `useAutoChat` skips the chip). The steps are pinned by `LeadSteps` |

A plan page at that level shows the badge "No approval needed" and no **Approve** or **Ask for changes** button (`AutoPlanToolbar`); the Lead starts the Build on its own.

- The label is `planApproveLabelOf`, shared with the run plan button. The button
  uses `useAutoPlanApproval`, like the plan view, and tells the Auto root.
- Approval saved but Auto not told: the plan view and the dock offer **Resend
  approval**, which sends "Approved plan v1." again.
- A discarded or superseded plan never asks; used and no approval are not asks.
- A planner delegated after a waiting plan replaces it (`planLineOf`): Ask for
  changes says why it is disabled (`planBlockedReasonOf`), and the dock shows
  no Approve: its CTA would name the plan being replaced. v1 reads Superseded.
  An open revise, even one that waits for its Next step, reads Updating
  (`dockPlanOf`); the owner who still wants v1 approves it from the plan view
  (`AutoPlanToolbar`). A planner still at `awaiting_confirm` does not replace it.
- A plan card in the chat that was delivered before a newer version says
  "Replaced by v3. Open it" and opens the latest version, whose Approve works.
  It never offers a dead Approve (`replacedBy` in `artifactLinksOf`). A plan that
  waits shows no card in the chat only while the dock shows it
  (`delegationArtifactsOf`), so one is always reachable.
- **Keep plan v1** stores `request.keptBase` (`keepAutoPlanBase`, refused once v1
  is not current); only then does v1 ask again. A late failure or change for an
  older version says nothing.
- The approved line does not unmount; it leaves once the tree rests. An artifact
  that needs no approval shows only on its result card.

**Comments not sent** reads "2 comments on plan v1 not sent to the Planner" with
a filled **Send to planner**; **Approve anyway** and **Discard your comments**
are in its menu (`AutoDockPlanComments`, rule from `planPrimaryOf`); Discard
asks first inside the menu and names a failure. Review
changes stays out while a project ask, a next step or a plan waits
(`isAutoTreeAtRestOf`). The dock shows one decision at a time: a next step
waits behind a plan, and the revise of that plan replaces its Approve.

### The live row

While the Lead works, one live row sits under the last message of the chat
(`AutoLiveRowView`, placed by `useAutoLiveRow` as a tail insertion). It says
the most specific live fact and changes as the Lead works: what the Lead's tool
does (**Reading checkout.ts**, **Running pnpm test**), else **Thinking** or
**Writing the answer**, else what the phase is (**Deciding what to do next**,
**Starting agents**, **Waiting for Implementer and Reviewer**, **The Lead is
reading the results**, a refused hand over in the user voice). While agents of
a plan run, the row names the waiting job and carries no counter, because the
card above counts the steps. A clock and the
glyph of the live state sit beside it (`TailClock`, `TailGlyph`). The row goes
away when the next message lands, when the tree rests, stops, waits at the limit
or fails, and it asks nothing: those states keep their dock block.

- The text comes from `autoLiveRowOf`: the tool and thinking phrases from
  `workingPhraseOf` and `livePhraseOf`, the phase phrases from `waitingTextOf`.
  No second phrase mapper.
- The status is said once. The strip above the composer keeps **Stop run** and
  its quiet actions, never the sentence or the clock (`autoDockStopOf` returns
  an empty sentence). It is the one Stop of the page (`DockLiveLine`): the head has
  none.
- Stop is one button for the Lead and its agents (`autoDockStopOf`). Esc twice
  presses it, with **Esc again to stop** beside it. At the limit and on a failed
  tree Stop stays in the strip and the limit row keeps only the moves.
- Stop shows whenever a delegation is open, a plan that waits for approval and a
  blocked tree included (`openDelegationCountOf`). A tree stopped while the root
  was idle reads **Stopped by you** (`AutoDockLive`).
- The row follows the end of the chat while the chat is scrolled to the bottom
  (`useScrollPin` watches the content size).
- The plain agent chat and the chat of an agent the Lead started still show
  their live phrase in the strip above the composer.

### The state

Auto's attention state is said once, in the dock (`AutoDock`, `AutoDockAttention`,
phrases from `autoTreeLive`). What runs is said once, in the live row at the end
of the chat. The state covers what runs,
**Starting agents**, **Reading the results**, **Deciding what to do next**, a
refused hand over in the user voice, the limit row with one **Raise to $15.00**
(`LeadBudgetNotice`, [limits.md](limits.md#at-the-limit)) that names the agents still
running when there are any, and a block reason with
**Retry**. A block caused by two refused hand overs is the **Nothing started** card
instead (`AutoDockBreaker`), with one line per reason and **Retry the request**. The steps of the failed turn open from the **N steps** line of the
chat, in the Tool calls drawer.

- The reason wraps to two lines and opens whole in a tooltip on hover and focus
  (`TailLine`, `TruncatedText` `lines={2}`, `isFocusable`).
- Only `deciding` reads **Deciding what to do next**. A resting tree
  (`answering`, `done`, `finished`) draws no tail and no Stop.
- A failed Stop or Retry says why inline under the line, never only in the
  notifications.
- While Auto's turn runs, the live row speaks with the tool or thinking phrase.
  No separate strip lists running children.

## The composer

"Message Lead" at rest and while the Lead waits, or "Message Lead, or describe
changes to plan v1", with **Ask first** like any agent composer. The composer of
Auto and its children hides the session's permission mode picker: a tree member
runs with its role's access. The composer toolbar holds the level chip and the
permission chips ([permissions.md](permissions.md#the-level-chip)); the limit
setting holds the limit ([limits.md](limits.md)).
