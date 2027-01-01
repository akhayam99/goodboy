# The Lead chat page

> **Read this when** you change the head of a Lead page, its message box, the
> spend chip and its popover, the composer, the Lead's row in the Overview, **Mark
> done** or the comments quoted at the top. **Not for** the rows of agents
> ([agents.md](agents.md)) or how a limit works ([limits.md](../limits.md)).

## The Overview row

A tree is one row: the state word and the cost of the whole tree. The word
follows the phase: **Deciding what to do**, **Starting agents**, **Waiting for
Implementer and Tester**, **Needs you**, **Reading the results**, **Failed**,
**Stopping**, **Stopped by you**, **Done**. Children live in the
chat, not the Overview.

### Finishing

Only with the Close the work row at Lead (level 5) does an
accepted `finish` settle the turn in the stored phase `finished`, in the same
guarded write (`settleAutoTurn`, `readIsLeadClosing`). At You, levels 1 to 4, the
tree rests, and a tree resting after its agents settled (phase `done`) reads
**Done**.

**Mark done** (`agent.done`, `markLeadDone`, undoable) moves a resting tree to
`finished` through `moveRestingAutoTree`: one write that needs a resting
phase, no stop, no running turn and no open delegation, else "The Lead is working
again. Mark it finished once it rests." A finished tree is left out of recovery;
a message reopens it to **Deciding**.

## The head

The head is the one page head every session page shares (`SessionPageHead`): the
back button on its own row, then two rows and never more. Row one is the run
title and, at the right, **Chat** and **Agents** and a `⋯` menu
(`LeadHeadTail`): no Stop and no cost, which live in the message box. Row two is
one quiet line of plain text (`AgentPageHead`, `SessionHeadMeta`): the state dot
and word, the clock while it runs (`leadClockStartOf`), the model, then the
ticket and the name of the session (`headPlaceOf`).

The title stays on one line, cut with the whole text on hover, so a head is as
tall with a title of 200 characters as with a short one. The quiet line gives up
its facts by the width of the pane, never of the window: the place under 896px,
the clock under 672px, "on provider" on an agent page under 512px. The state and
the model never go. Until the runs are read the state is a skeleton
(`LeadHeadState`).

- The back button names the page you came from, else the Overview
  ([session-rail.md](../../navigation/session-rail.md#the-back-button)). Back
  from an agent returns to the card that opened it (`useLeadCardReturn`). The
  run title shows once, in the title row, and whole on hover.
- The run title is the first line of the ask (`autoRootTitleOf`), carried by the
  tree view (`AutoTreeView.rootAsk`, `readFirstUserText`) so no transcript loads:
  the root's first `operator_text`, else its first `user_text` not marked
  `deliveredBy: 'auto'`, then the transcript brief, then `agentHeadingOf`. A
  double click renames it.
- The Runs tab is the list of runs. The head holds no switch between them.
- A run started from review comments draws `CommentRunOriginLine` first in the
  page body, above the steps. The head holds no button on its quiet line.
- The state word is `LeadHeaderWord`. The agent count and the plan name are not in
  the head; the Runs rows say them.
- The tree of what Auto spawned is on the Lead page
  ([lead-page.md](../lead-page.md#the-lead-page)). Every state word comes from one
  map (`autoTreeWordOf` for Auto, `delegationCardOf` for a child).

## What the chat and the Overview add

An Auto agent's chat gets its delegation lines and its tail through the
`insertions` prop of `ChatView` (`useAutoChat`). The Overview hides the children
of a tree and draws its state from `autoFactsByAgentId`.

## The state word

The Lead page and an agent page draw no settings line. Their page head holds the
state first on the quiet line under the title (`AgentHeadState`, `LeadHeadState`,
`useAgentGlance`), built by `agentGlanceOf` through `glanceOf`.

- The dock and the tail say the sentence, and both read one glance
  (`useConversationGlance`, `conversationAskOf`), so word and sentence never
  disagree.

## The spend chip

- The spend chip (`LeadSpendChip`, named "Spent $98.84 of $100.00") is the first
  thing right of the level in the composer toolbar, drawn by `ComposerSpend` on
  every page with a message box: a Lead and the agents it started show the
  Lead's chip, any other agent its own spend with the session limit
  (`SessionLimitSetting`). It is the only limit control of a Lead. It reads the
  facts of the limit (`spentOfLimitTextOf`, the function its popover reads too),
  so it only grows, and turns to the warning tone near the limit and the danger
  tone at it (`leadSpendToneOf`). Until the spend is read it is a skeleton,
  never an amount.
- Its popover, **Spend**, reads top down: `leadLimitFiguresOf` (spent of the
  limit, left, reserved for the running turn, this request, turns), then the
  Lead with its share and the three costliest agents with the rest folded into
  "n more" (`leadSpendRowsOf`, this request only), then, on a Lead with a limit,
  how many turns have no price (`CoverageNotice`), then the raise steps
  (`LeadBudgetRaiseForm`) and the **Change limit** form (`LeadLimitForm`). A
  share above a quarter on a request above 0.50 USD reads in the warning tone.

## The message box

"Message the Lead" at rest and while the Lead waits, or "Message the Lead, or
say what to change" while a plan waits, with **Ask first** like any agent
composer. The composer of Auto and its children hides the session's permission
mode picker: a tree member runs with its role's access. The Lead shows it only
while a chosen mode is stricter than its level
([level.md](../permissions/level.md#the-mode-a-person-chose-wins-when-it-is-stricter)).
The composer toolbar holds the level chip and the permission chips
([level.md](../permissions/level.md#the-level-chip)); the limit setting holds
the limit ([limits.md](../limits.md)).

- The box is the text and one row of settings, at one height in every state.
  What needs an answer, what stopped, what runs and what waits to be read are in
  the chat.
- Its one round button (`SendControl`) is **Stop** while the run is live and the
  box is empty, and **Send** as soon as there is text. Enter queues, ⌘Enter
  sends now, and while a permission of this agent waits the button reads **Send
  and deny**.
- Under 512px the box leaves out the number of the level, the limit after the
  amount and the effort. Their full words stay in the names a screen reader
  gets.
- The level chip (`LevelSetting`) sits in the composer toolbar; ⌘⇧P opens it
  ([level.md](../permissions/level.md#the-level-chip)).
- The permission picker is always mounted in the composer, so an open event
  (`goodboy:open-permission-picker`) opens its popover. The Lead's limit opens
  from the spend chip beside it (`autoLimitOpenEvent`), which is mounted with it.

## The menu of the head

The menu holds **Reply length** first (`LeadReplyLength`,
`useLeadReplyLength`, one write of `setAgentVerbosity` for this Lead that
keeps the latest pick and, on a failure, keeps the old length and says why),
then **Rename** and **Mark finished** while Auto rests and its turn is not
running. Steps open from a turn's summary line. The **Agents** view has no
message box, and the box shows Send over Stop once there is text, so the menu
always holds **Stop run** while the run is live (`leadStopEntryOf`, the stop
of the box), and a stop that fails says why above the graph.

## Edit cards and footers

- A Lead edit card is two lines in one column: the file name first, its folder
  cut with the full path in a tooltip, the `+n -n` counts and the actions that
  never shrink, then the short hash, the state word, the summary and the branch
  (`LeadEditCard`, `leadEditPathOf`). Replies carry no left padding, so text,
  cards and the trace share one edge.
- A turn whose rows hold no text and no card of its own draws no footer
  (`bodylessUsageKeysOf`). A running agent's bar stops at 90 percent until its
  state is done (`agentRunFractionOf`).

## The comment quote

A Lead that started from review comments (`sourceKind: 'comment_run'`) opens its
chat with the comments quoted once (`useCommentRunQuote`, `CommentRunQuote`),
above the first message of the run. The app draws it, the model does not: the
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
