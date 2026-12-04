import { oneLine } from './oneLine';
import type { LeadPlan, LeadPlanChange, LeadPlanStep } from './leadPlan';

const APPROACH_HEADING = '## Approach';
const STEPS_HEADING = '## Steps';

type StepLineParams = {
  readonly step: LeadPlanStep;
};

const stepLineOf = ({ step }: StepLineParams): string => {
  const after = step.after.length === 0 ? '' : ` (after ${step.after.join(', ')})`;
  return `- ${step.id} ${oneLine({ text: step.title })}: ${oneLine({ text: step.task })}${after}`;
};

type MarkdownParams = {
  readonly plan: LeadPlan;
};

export const leadPlanMarkdownOf = ({ plan }: MarkdownParams): string =>
  [
    APPROACH_HEADING,
    '',
    plan.approach,
    '',
    STEPS_HEADING,
    '',
    ...plan.steps.map((step) => stepLineOf({ step })),
  ].join('\n');

type ApproachParams = {
  readonly sourceText: string;
};

export const leadPlanApproachOf = ({ sourceText }: ApproachParams): string => {
  const lines = sourceText.split('\n');
  const start = lines.indexOf(APPROACH_HEADING);
  if (start < 0) {
    return '';
  }
  const end = lines.indexOf(STEPS_HEADING, start);
  return lines
    .slice(start + 1, end < 0 ? lines.length : end)
    .join('\n')
    .trim();
};

type ChangeTextParams = {
  readonly change: LeadPlanChange;
};

const changeTextOf = ({ change }: ChangeTextParams): string => {
  if (change.kind === 'added') {
    return `added ${change.id}`;
  }
  if (change.kind === 'split') {
    return `split ${change.id} into ${change.into.join(' and ')}`;
  }
  return `dropped ${change.id}${change.reason === '' ? '' : ` (${change.reason})`}`;
};

type ChangeLineParams = {
  readonly revision: number;
  readonly changes: ReadonlyArray<LeadPlanChange>;
};

export const leadPlanChangeLineOf = ({ revision, changes }: ChangeLineParams): string =>
  oneLine({
    text: `Plan v${revision}: ${changes.map((change) => changeTextOf({ change })).join(', ')}`,
    max: 200,
  });

type CreatedLineParams = {
  readonly plan: LeadPlan;
};

export const leadPlanCreatedLineOf = ({ plan }: CreatedLineParams): string =>
  `Plan v1: ${plan.steps.length} steps`;

export type LeadPlanAgent = Readonly<{
  stepId: string;
  delegationId: string;
  role: string;
  state: string;
  outcome: string | null;
}>;

type SectionParams = {
  readonly artifactId: string;
  readonly revision: number;
  readonly approval: 'needs_approval' | 'approved' | 'revising';
  readonly plan: LeadPlan;
  readonly agents: ReadonlyArray<LeadPlanAgent>;
};

type AgentLineParams = {
  readonly agent: LeadPlanAgent;
};

const agentTextOf = ({ agent }: AgentLineParams): string =>
  `${agent.delegationId} ${agent.role} ${agent.state === 'settled' ? (agent.outcome ?? 'settled') : agent.state.replace('_', ' ')}`;

type PlanStepLineParams = {
  readonly step: LeadPlanStep;
  readonly agents: ReadonlyArray<LeadPlanAgent>;
};

const planStepLineOf = ({ step, agents }: PlanStepLineParams): string => {
  const own = agents.filter((agent) => agent.stepId === step.id);
  const after = step.after.length === 0 ? '' : `, after ${step.after.join(', ')}`;
  const state =
    own.length === 0 ? 'no agent yet' : own.map((agent) => agentTextOf({ agent })).join('; ');
  return `- ${step.id} ${oneLine({ text: step.title, max: 80 })}${after}: ${state}`;
};

export const LEAD_PLAN_PATCH_SHAPE =
  '{"action":"plan","artifact":"<plan id>","revision":<version>,"patch":[{"op":"add","id":"s5","title":"...","task":"...","after":["s4"]},{"op":"split","step":"s3","into":[{"id":"s3a","title":"...","task":"..."},{"id":"s3b","title":"...","task":"..."}]},{"op":"drop","step":"s4","reason":"..."}]}';

export const LEAD_PLAN_CREATE_SHAPE =
  '{"action":"plan","title":"...","approach":"<two sentences at most>","steps":[{"id":"s1","title":"...","task":"...","after":[]},{"id":"s2","title":"...","task":"...","after":["s1"]}]}';

export const LEAD_PLAN_NONE_TEXT = [
  'PLAN',
  'You have no plan. Write one only when the work has parts: ordered parts, two repositories, two writers, or the user asks. One area of work or a small change takes none.',
  `Write it before your delegate block: ${LEAD_PLAN_CREATE_SHAPE}. At least 2 steps, short ids, an approach of two sentences at most. Then put "step":"<id>" on each child that works a step.`,
].join('\n');

export const leadPlanSectionOf = ({
  artifactId,
  revision,
  approval,
  plan,
  agents,
}: SectionParams): string => {
  const state = approval === 'approved' ? 'approved' : 'waiting for the user to approve it';
  return [
    'YOUR PLAN',
    `${artifactId} v${revision}, ${state}.`,
    `Approach: ${oneLine({ text: plan.approach, max: 300 })}`,
    ...plan.steps.map((step) => planStepLineOf({ step, agents })),
    `Put "step":"<id>" on each child that works a step. To change the plan send ${LEAD_PLAN_PATCH_SHAPE} citing version ${revision}; a version that is not the latest is refused. A step that has an agent cannot be split or dropped.`,
  ].join('\n');
};
