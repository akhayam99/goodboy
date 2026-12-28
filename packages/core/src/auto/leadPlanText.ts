import { oneLine } from './oneLine';
import type { LeadPlan, LeadPlanChange, LeadPlanDropped, LeadPlanStep } from './leadPlan';

const APPROACH_HEADING = '## Approach';
const STEPS_HEADING = '## Steps';
const DROPPED_HEADING = '## Dropped';

type StepLineParams = {
  readonly step: LeadPlanStep;
};

const newPlanStepLineOf = ({ step }: StepLineParams): string => {
  const after = step.after.length === 0 ? '' : ` (after ${step.after.join(', ')})`;
  return `- ${step.id} ${oneLine({ text: step.title })}: ${oneLine({ text: step.task })}${after}`;
};

type MarkdownParams = {
  readonly plan: LeadPlan;
};

type DroppedLineParams = {
  readonly entry: LeadPlanDropped;
};

const droppedLineOf = ({ entry }: DroppedLineParams): string =>
  `- ${entry.id} ${oneLine({ text: entry.title })}: ${oneLine({ text: entry.reason })}`;

export const leadPlanMarkdownOf = ({ plan }: MarkdownParams): string =>
  [
    APPROACH_HEADING,
    '',
    plan.approach,
    '',
    STEPS_HEADING,
    '',
    ...plan.steps.map((step) => newPlanStepLineOf({ step })),
    ...(plan.dropped === undefined || plan.dropped.length === 0
      ? []
      : ['', DROPPED_HEADING, '', ...plan.dropped.map((entry) => droppedLineOf({ entry }))]),
  ].join('\n');

const DROPPED_ID_RE = /^- (\d{1,3}[a-z]?) /;
const TITLE_END = ': ';

type DroppedParams = {
  readonly sourceText: string;
};

export const leadPlanDroppedOf = ({
  sourceText,
}: DroppedParams): ReadonlyArray<LeadPlanDropped> => {
  const lines = sourceText.split('\n');
  const start = lines.indexOf(DROPPED_HEADING);
  if (start < 0) {
    return [];
  }
  return lines.slice(start + 1).flatMap((line): ReadonlyArray<LeadPlanDropped> => {
    const match = DROPPED_ID_RE.exec(line);
    if (match === null) {
      return [];
    }
    const rest = line.slice(match[0].length);
    const end = rest.indexOf(TITLE_END);
    if (end < 0) {
      return [];
    }
    return [
      {
        id: match[1] ?? '',
        title: rest.slice(0, end),
        reason: rest.slice(end + TITLE_END.length),
      },
    ];
  });
};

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
  readonly isApprovalAsked: boolean;
  readonly plan: LeadPlan;
  readonly agents: ReadonlyArray<LeadPlanAgent>;
};

type AgentLineParams = {
  readonly agent: LeadPlanAgent;
};

const agentTextOf = ({ agent }: AgentLineParams): string =>
  `${agent.delegationId} ${agent.role} ${agent.state === 'settled' ? (agent.outcome ?? 'settled') : agent.state.replaceAll('_', ' ')}`;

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
  '{"action":"plan","artifact":"<plan id>","revision":<version>,"patch":[{"op":"add","id":"5","title":"...","task":"...","after":["4"]},{"op":"split","step":"3","into":[{"id":"3a","title":"...","task":"..."},{"id":"3b","title":"...","task":"..."}]},{"op":"drop","step":"4","reason":"..."}]}';

export const LEAD_PLAN_CREATE_SHAPE =
  '{"action":"plan","title":"...","approach":"<two sentences at most>","steps":[{"id":"1","title":"...","task":"...","after":[]},{"id":"2","title":"...","task":"...","after":["1"]}]}';

export const LEAD_PLAN_NONE_TEXT = [
  'PLAN',
  'You have no plan. Write one only for three or more jobs in order, two repositories, two writers, or when the user asks. Code and its tests in one area are one job of one implementer. One job, or one look and then one job, takes no plan.',
  `Write it before your delegate block: <<auto>>${LEAD_PLAN_CREATE_SHAPE}<</auto>>. At least 2 steps, short ids, an approach of two sentences at most. Then put "step":"<id>" on each child that works a step. If the user wants the plan before anything changes, send the plan alone and start no writer until they approve it.`,
].join('\n');

type StateParams = {
  readonly approval: SectionParams['approval'];
  readonly isApprovalAsked: boolean;
};

const leadPlanStateOf = ({ approval, isApprovalAsked }: StateParams): string => {
  if (!isApprovalAsked) {
    return 'no approval needed';
  }
  return approval === 'approved' ? 'approved' : 'waiting for the user to approve it';
};

export const leadPlanSectionOf = ({
  artifactId,
  revision,
  approval,
  isApprovalAsked,
  plan,
  agents,
}: SectionParams): string => {
  const state = leadPlanStateOf({ approval, isApprovalAsked });
  return [
    'YOUR PLAN',
    `${artifactId} v${revision}, ${state}.`,
    `Approach: ${oneLine({ text: plan.approach, max: 300 })}`,
    ...plan.steps.map((step) => planStepLineOf({ step, agents })),
    ...(plan.dropped === undefined || plan.dropped.length === 0
      ? []
      : [
          `Dropped: ${plan.dropped.map((entry) => `${entry.id} ${oneLine({ text: entry.title, max: 60 })}`).join(', ')}`,
        ]),
    `Put "step":"<id>" on each child that works a step. To change the plan send ${LEAD_PLAN_PATCH_SHAPE} citing version ${revision}; a version that is not the latest is refused. A step that has an agent cannot be split. A step whose agents all settled is dropped with a reason; one still working is not. A patch cannot change the task of a step or the approach: drop the step and add a new one.`,
  ].join('\n');
};
