# The plan card

> **Read this when** you change how a plan shows in the Lead chat: approve, on
> hold, failed, dropped or replaced, and comments on a plan. **Not for** what an
> approval does to the run
> ([workflows-and-plans.md](../workflows-and-plans.md#plans)) or the steps as
> rows ([agents.md](agents.md#the-trace)).

## The plan in the chat

`planInsertionsOf` places one item per plan, where its Planner finished
(`planAskedAtOf`, `placedBeforeOf`), under the reply of the Lead that presents
it: the delivery that carries the results lets it pass once (`isAnnouncedIn`,
`insertionQueueOf`). So the reply to your approval always comes after the line
that says you approved. `dockPlanOf` decides its state; the glance, the
placeholder and the retry targets read it too. It keeps its place through every
state. A step that the version before did not have like that is marked **New**
or **Changed** (`usePlanStepMarks`, `planStepMarksOf`); a failed read marks
nothing.

What each state shows:

- **Waits**: the card **Approve the plan?** (**Approve plan 2?** from the second
  version): the steps, **Approve and build**, **Read the plan**.
- **On hold**: the line "Plan 1 is on hold. The Lead reads your message", "The
  next step changes it", or "The Planner works on plan 2"; no Approve until then
  (`sentAboutPlanOf`).
- **Failed**: the card **Plan 2 failed. Try again?** with the reason, **Retry
  plan 2**, **Keep plan 1**.
- **Drop**: the card **Drop the plan?** with the reason of the Lead, **Approve
  and build**, **Drop plan 1**, no key.
- **Approved**: the line "You approved the plan", which opens the steps, and
  **Read**.
- **Replaced**: the line "Plan 1 replaced by plan 2", at the place of the old
  version.
- **Level 4+**: nothing. The plan is consumed, and `LeadSteps` counts its steps.

A plan page at that level shows the badge "No approval needed" and no
**Approve** or **Ask for changes** button (`AutoPlanToolbar`); the Lead starts
the Build on its own.

- There is no button to ask for changes in the chat. What you write while the
  plan waits is the change, and the old plan can't be approved until the Lead
  has read it. If the Lead only answers, the card comes back.
- The card uses `useAutoPlanApproval`, like the plan view, and tells the Auto
  root. The label is `AUTO_PLAN_APPROVE_LABEL` in both.
- Approval saved but Auto not told: the plan view and the chat offer **Resend
  approval**, which sends "Approved plan v1." again. That message is never a
  bubble: the tail insertion or a group of agents claims it (`claimsReply`), and
  the line of the plan says it.
- A discarded or superseded plan never asks; used and no approval are not asks.
- A planner delegated after a waiting plan replaces it (`planLineOf`). An open
  revise, even one that waits for its next step, puts the plan on hold
  (`dockPlanOf`); if you still want plan 1, approve it from the plan view
  (`AutoPlanToolbar`). A planner still at `awaiting_confirm` does not replace
  it.
- A plan card in the chat that was delivered before a newer version says
  "Replaced by v3. Open it" and opens the latest version, whose Approve works.
  It never offers a dead Approve (`replacedBy` in `artifactLinksOf`).
- **Keep plan 1** stores `request.keptBase` (`keepAutoPlanBase`, refused once v1
  is not current); only then does v1 ask again. A late failure or change for an
  older version says nothing.
- Comments you did not send ask first: **Send your 2 comments on the plan?**
  with **Send to planner**. **Approve anyway** and **Discard your comments** are
  in its menu (`PlanCommentsDecision`, rule from `planPrimaryOf`); Discard asks
  first inside the menu and names a failure.
