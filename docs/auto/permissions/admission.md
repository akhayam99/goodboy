# Whether an agent starts or waits

> **Read this when** you change why a start of the Lead waits for a yes, what a
> plan has to be before a writer takes it, or what a changed level does to a
> waiting start. **Not for** refusals of a malformed request
> ([blocks.md](../blocks.md#refusals)) or the card that confirms a start
> ([workflows-and-plans.md](../workflows-and-plans.md#confirming)).

## Admission rows

Admission reads four rows of the level
(`store/runtime/auto/admission/readAdmissionPermissions.ts`) for each handoff
after resolving the child.
`readAdmissionSnapshot` reads them and `admit.ts` applies them to the child
state, receipt and plan use.

| Row                     | At admission                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start agents that read  | Whether a reader waits for your confirmation (`admissionStateOf`, which asks `startWaitOf` with the level)                                                        |
| Start agents that write | The same for a writer; After the plan and Free start it; `confirm: true` still asks                                                                               |
| Approve the plan        | The plan gate for a writer that takes a plan (`isAdmissionPlanGateOn`, which asks `levelGateOf`, also inside the transaction through `inputArtifactStatementsOf`) |
| Add a project           | The mount mode of `applyMountBlock`                                                                                                                               |

`startWaitOf` (`packages/core/src/auto/startWaitOf.ts`) is the one place that
says whether a start waits: the start row of the level, a question
(`"confirm":true` or an ambiguous brief) at every level, and a proposal below
level 5. At level 5 the recommended next step starts at once. Push, force push,
pull request, merge, dependency and delete asks keep their own rows, and the
spend limit still stops the run.

At levels 4 and 5 a writer may use an unapproved plan; revision and artifact
checks still apply ([blocks.md](../blocks.md#a-plan-feeds-one-writer-per-role)).

While the plan gate is on and the tree holds an approved plan, a writer that
does not cite it is refused `plan_input_missing`, and the refusal names the
plan id to put in `"artifacts"`. A retry, a revise, a substep and a reader pass
(`planMissingRefusal`, fed by `approvedPlans` of `readAdmissionSnapshot`).

### Changes before the launch or the confirm

Changing the level or a row never starts a waiting child, and never loosens a
proposal.

- When `launchChildren` claims an accepted child, `isStartRowHeld` reads its
  start row again and moves it back to `awaiting_confirm` if it now asks. Only a
  start you confirmed skips this: `confirmDelegation` writes
  `request.isStartConfirmed`, `continueChild` from you carries it, admission
  writes it false, so a retry never inherits it.
- `confirmDelegation` reads Approve the plan again and, if it now asks, checks in
  its transaction that the writer's plan is approved at the revision it took
  (`readPlanApprovalGuards`). If not it returns `refused`, the proposal stays and
  the bar shows `CONFIRM_REFUSED_REASON`; the way out is to decline. Two confirms
  start one child (the second reads `lost`).
