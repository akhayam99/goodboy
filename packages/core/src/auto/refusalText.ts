import { AUTO_TREE_LIMITS } from './limits';
import type { AutoRefusalCode } from './refusals';
import { REVIEW_SMALL_WAY_FORWARD } from './reviewGate';

export const AUTO_REFUSAL_TEXT = {
  request_conflict:
    'That request id was already used with a different spec. Send the same spec again to repeat the call, or use a new id.',
  depth_cap: 'Only the Lead of a conversation hands work over. An agent never delegates.',
  substep_cap: 'A substep never has its own. Answer it yourself.',
  empty_batch: 'The batch has no children.',
  budget:
    'This conversation reached its limit, so nothing new starts. The app shows the user a control to raise it: say what is done and what waits.',
  already_yielded:
    'You already handed work over in this turn. End your turn now. The agents start when it is over.',
  not_deciding: 'This is not a turn you are answering in right now.',
  tree_stopped: 'This conversation was stopped.',
  generation_changed: 'The work was restarted since this turn began.',
  not_owner: 'Another window runs this conversation. Try again in a moment.',
  artifact_unknown: 'That artifact does not belong to this conversation.',
  stale_revision: 'That artifact has a newer version. Read it again and retry once.',
  artifact_consumed:
    'That artifact was already used for work. Hand over a new piece of work instead.',
  artifact_discarded: 'That artifact was discarded.',
  artifact_busy: 'That artifact, or the agent that made it, is already being worked on.',
  artifact_revising: 'That artifact is being rewritten. Wait for the new version.',
  artifact_unapproved:
    'The user has not approved that plan yet. If the user already told you in this chat to approve it or to run it, end your turn with an approve block that cites their message. Otherwise say the plan waits for their approval.',
  approval_refused:
    'The plan was not approved: the app did not accept the message you cited. Read what the user wrote last and decide again.',
  plan_input_missing:
    'The user approved a plan, and a writer starts from it. Add the plan id to "artifacts" on that child.',
  role_mismatch: 'A revise goes to the role that made the artifact.',
  tree_busy: 'The conversation is busy right now. Try again.',
  spec_invalid: 'The spec is not valid.',
  role_unknown: 'That is not a role you can hand work to.',
  no_provider: 'No model is available for that role right now.',
  provider_unproven: 'The model chosen for that role cannot be confined to the role yet.',
  mount_missing: 'That mount cannot be used.',
  mount_ambiguous: 'More than one mount matches.',
  mount_elsewhere: 'That project is already added on another branch.',
  delegation_unknown: 'That agent does not belong to this conversation.',
  question_unknown: 'That agent asked no such question.',
  not_paused: 'That agent is not waiting for an answer.',
  no_run: 'There is no turn to attach this to.',
  retry_unavailable: 'That agent cannot be retried right now.',
  role_lacks_shell:
    'That role does not have the capability the task needs, so nothing was started.',
  role_narrower:
    'A narrower role fits this task. Send it to that role, or keep yours with "roleReason".',
  crew_too_big:
    'This work needs fewer agents: one light agent for a small change, one planner for a plan.',
  second_not_ok:
    'That light agent came back not ok twice. Ask the user with a propose block whose child names it with "retryOf" or "replaces".',
  review_small: `The change is below the floor for a review. ${REVIEW_SMALL_WAY_FORWARD}`,
  return_limit: `That agent came back ${AUTO_TREE_LIMITS.returnsPerDelegation + 1} times, so it cannot be continued. Hand the task to another role with "replaces", or ask the user with a propose block whose child names it with "retryOf" or "replaces".`,
  task_rebrief_limit: `That task was handed to a new agent ${AUTO_TREE_LIMITS.rebriefsPerTask} times already. Ask the user with a propose block whose child names it with "retryOf" or "replaces".`,
  same_brief_relaunch:
    'That role already came back twice on this same brief. Change the brief to what the role can do, or pick the role that can, and say so in one line.',
  not_returned: 'That agent did not come back to you, or you already decided about it.',
  message_limit:
    'That agent got too many messages. Stop it with a stop block, or continue it with "retryOf" and a "task" once it is done.',
  not_running: 'That agent is waiting for an answer, not working. Answer it with an answer block.',
  check_pending:
    'The first check of the workflow is not reported yet. Do the check, then send a follow block when it passes or a hold block when it fails. Agents that change files start after the follow block.',
  held: 'You stopped this run with a hold block. Nothing new starts until the user answers.',
  edit_too_big:
    'That edit is past what you change yourself: at most 3 files and 30 changed lines. Nothing was written. Hand it to one light implementer.',
  edit_refused: 'The app did not apply that edit.',
} as const satisfies Readonly<Record<AutoRefusalCode, string>>;

export type RefusalChild = Readonly<{
  slot: number;
  code: AutoRefusalCode;
  message?: string;
  latestRevision?: number | null;
}>;

type DescribeParams = {
  readonly code: AutoRefusalCode;
  readonly message?: string;
  readonly perChild?: ReadonlyArray<RefusalChild>;
};

export const describeAutoRefusal = ({ code, message, perChild = [] }: DescribeParams): string => {
  const lines = [message ?? AUTO_REFUSAL_TEXT[code]];
  for (const child of perChild) {
    const latest =
      child.latestRevision === null || child.latestRevision === undefined
        ? ''
        : ` (latest version ${child.latestRevision})`;
    lines.push(
      `child ${child.slot + 1}: ${child.code}${latest}${child.message === undefined ? '' : `: ${child.message}`}`,
    );
  }
  return lines.join('\n');
};
