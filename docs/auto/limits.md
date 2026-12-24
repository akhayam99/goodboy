# Lead limits and spend

> **Read this when** you change the spend limit of a Lead run: the Limit chip,
> No limit, how the session budget caps it, what happens at the limit, or a
> number of money on screen. **Not for** the other guards that stop a tree
> ([stops.md](stops.md)) or the workspace default itself
> ([workflows.md](../workflows.md#workflow-rules)).

## Where a limit comes from

A workspace that never saved run rules starts every run on
`DEFAULT_RUN_LIMIT_USD` (5 USD) with a pause. Saving rules with no amount is the
explicit **No limit** (`runDefaultLimitOf`, `useWorkflowRules`). The workspace
default is the Limit of Workflows › **Every run**, and a start never stores a
limit: an amount typed on the form is for that run only.

- The **Limit** chip of **Start a run** (`useAutoTreeLimit`) starts on the
  workspace's **Every run** default (`runDefaultLimitOf`), or on the session
  budget when it pauses and is smaller ("Limit for this run", with **No
  limit**), and on No limit when neither is set (`autoLimitOf`). The smallest limit pauses Auto.
- A new tree starts on the smaller of the session cap and the workspace Limit
  (`autoTreeLimitOf` in `packages/core/src/auto/`, which names the winner).
- A session budget that only warns caps nothing: every path reads the session cap
  through `pausingSessionCapOf` (`apps/desktop/src/features/budget/`), which
  gives `null` for one.
- A session budget that pauses set under a running Lead's limit lowers it
  (`setSessionBudget` calls `lowerAutoLimitsToSession`): one write per unfinished
  tree, lowering only a cap still above it. Only the write checks cap and phase,
  never the earlier read, so a cap lowered first elsewhere is never raised and a
  cap raised after the read is lowered too. The next turn pauses on what is
  spent.

### A limit picked for one Lead

`run.limit` (`store/runtime/runLimit/`) maps the root agent id to dollars, or to
`null` for No limit. `readRunLimit` tells inherited (no entry), capped and
uncapped apart. `spawnAgent` writes it before the agent row exists, and
`startAutoTree` reads it instead of the workspace default, in whichever window
creates the tree. An uncapped Lead ignores the workspace default; a lower session
cap still wins.

## Changing the limit

The spend chip of the message box (`LeadSpendChip`) opens **Spend**: the spend
figures, then the **Change limit** form (`LeadLimitForm`) with the limit ("$5.00 from Harborline" by `autoLimitWordsOf`: the source
names the winner, "this Lead" once set), and the popover ends with the chain ("This Lead $5.00, then session $8.00, then
Harborline $5.00. $5.00 comes first.").

- The chip reads "$98.84 of $100.00" (`spentOfLimitTextOf`). What the popover lists is in [chat.md](chat.md#the-page). With no limit the raise steps are absent and the **Change limit** form stays.
- The popover applies on Enter or close, also while the tree
  runs, with **Undo**. **Change limit** on a message the limit held opens it
  (`autoLimitOpenEvent`).
- Over a pausing session budget, or blank while one exists, it says the session
  limit comes first. Under spent plus reserved the write refuses.
- It changes only this conversation.

`setAutoTreeCap` (`store/runtime/auto/setAutoTreeCap.ts`) writes in one statement
that compares the cap it read and checks spent plus reserved, so no reservation
slips in between. A lost compare says "The limit changed in another window."; a
failed save keeps the popover open with the error. It leaves `phase_rev` alone,
so a running turn keeps its next step, then drives the tree, so a paused tree
resumes after a raise.

## No limit

A blank amount is **No limit**, a NULL `cap_usd` (m231), never a sentinel. A tree
is created with NULL when the run picks No limit, or when the workspace saved
rules with no amount and no session budget that pauses applies (`autoTreeCapUsd`). No limit is
refused while a session budget that pauses exists.

- The chip reads what is spent; the prompt says "no cap" and prints no left.
- The root turn claim and child admission pass a NULL cap
  (`autoBudgetCoversSql`), and the gates read it as unbounded
  (`autoRemainingForGates`). The tree never pauses on money.

## What the cap holds

The cap is checked against real spend: settled cost plus what running children
spent so far (`autoLiveUsdSql`).

- No money is held for a child and no child has a ceiling: it is admitted while
  money is left (or there is no limit) and runs until done.
- Only Auto's own answer holds `AUTO_TURN_CEILING_USD` (an aux job
  `AUTO_AUX_RESERVATION_USD`), so its turn never starts with less left.
- A child that reports no cost settles at 0, marked "cost unknown".
- A reservation stored on an attempt row is read as holding nothing.

The prompt tells Auto the spend left (`autoBudgetPromptLine`), never a count of
agents left.

## At the limit

The limit never throws away work. No new child is admitted and Auto's next turn
waits (`turnGate`, the budget reason), but nothing running stops.

- A running child finishes and settles with its commits, files and result kept,
  and may spend past the limit; the row says so.
- A child paused on a question is never timed out, so the Lead can still answer.
- Children waiting for a slot keep waiting; a raise starts them.
- The row above the text reads **Paused at the $50.00 limit** with **Raise to
  $75.00**. **Stop run** stays on its own line under it.

A raise drives the tree: the waiting results reach Auto in one turn. With nothing
left to deliver the pause ends too (`leaveBudgetBlock`). A raise that still does not cover Auto's turn keeps it paused with the results kept. How it
reads is in
[stops.md](stops.md#a-tree-at-its-limit).

## A low budget

When what is left of a limit is a tenth of it or less, and not nothing
(`isAutoBudgetLow`, from the same facts as every other figure), one row above the
text of the Lead's message box says "$3.90 left of $50.00" with **Raise to $75.00**
(`leadBudgetNoticeOf`, `LeadBudgetNotice`). It never wraps: in a narrow box it reads
"$3.90 left" and **Raise**, whose accessible name keeps the amount. The app decides
this from the figures, never from what the Lead wrote.

- **Raise** takes the first step of `leadBudgetStepsOf`, more than once when agents
  went past the limit, so the new limit always leaves room for one more answer
  (`nextCapOf`).
  The other steps and the box for another amount are in the popover of the chip.
- The row and the popover write through one hook (`useLeadBudgetRaise`, over
  `useAutoTreeCap` and `setAutoTreeCap`) with the cap it read. The new limit shows
  once it is written, in the chip and by the row going away, and Undo puts the old one
  back.
- A write that fails keeps the old limit and says why under the row ("The limit
  changed in another window."); pressing again retries from the stored limit. A
  pausing session limit comes first (`sessionLimitFirstOf`).
- A Lead at rest with nothing left reads "Nothing left of $50.00": it is not paused,
  its next turn would be.

## Spend on screen

Spend on screen is worked out from the telemetry rows of each agent's runs,
background summaries left out. One function owns each number.

- `agentOwnSpendById` (`shared/utils/`) is an agent's own spend: every run in
  its history and its current run. Tree rows, branch lines and the phone read it,
  so a helper of a helper counts once.
- `agentSpendById` adds every agent under it. Timeline rows, run costs and the
  cost of a row in the agents card (`useAgentSpendById`, worded by `spendTextOf`)
  read it, so a row cost is the same number as that agent's part of the head split.
- `leadSpendOf` gives one agent both, and `leadSpendRowsOf` words them: the chip
  says the total once, and the popover lists **Lead** and the three costliest
  direct agents (each with everything under it, from `agentSpendById`), the rest
  folded into "n more", only when agents spent. For a Lead the page counts only the records since the last human
  input to it, a request or a follow up and never an automatic helper delivery
  (`lastHumanInputMsOf`, `isForRequest`), and says **This request**;
  the run rows and the transcript footer stay lifetime figures.
- `leadShareOf` is the Lead's share of that run total, in whole percent. It flags
  a share above 25% on a run above 0.50 USD, read from the percent on screen.
  `leadSpendRowsOf` puts it after the Lead's amount, as `$0.61 · 20%`, in the
  warning tone when flagged.
- The earlier runs load with the session (`loadSessionRunHistory`, merged by
  `mergeRunHistory`). A failed load keeps what is there and says so, and the next
  open tries again. An answer that arrives after a workspace switch is dropped.

The limit popover reads the limit's own ledger instead, as **Spent so far**,
**Left** and **Reserved for the running turn** (`leadLimitFiguresOf`, read by the
spend chip). The ledger counts every settled Lead
turn and every settled agent run of the tree once; the run total sums
telemetry, so it can differ.

## One formula for money

What is left has one SQL formula (`autoRemainingUsdSql`, read by
`readAutoTreeSpend` and every admission check) and one JS formula
(`autoTreeSpendOf` in core, for seeds, fixtures and the delivery line); nothing
else subtracts. The delivery's budget line is built before the claim reserves the
turn's 0.50 USD, so it names that hold ("Held 0.50 USD for this answer. Left 0.68
USD.") and matches the rail's Left while the turn runs. It never speaks of money
reserved for agents. A delivery retried after a failed start reuses its text.
