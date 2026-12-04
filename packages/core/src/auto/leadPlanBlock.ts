import { clippedTextOf, isRecord } from '@goodboy/types/helpers';
import {
  LEAD_PLAN_APPROACH_CHARS,
  LEAD_PLAN_ID_PATTERN,
  LEAD_PLAN_REASON_CHARS,
  LEAD_PLAN_STEPS_MAX,
  LEAD_PLAN_TASK_CHARS,
  LEAD_PLAN_TITLE_CHARS,
  leadPlanCreateRefusal,
  type LeadPlan,
  type LeadPlanOp,
  type LeadPlanStep,
} from './leadPlan';
import { LEAD_PLAN_CREATE_SHAPE, LEAD_PLAN_PATCH_SHAPE } from './leadPlanText';

export type LeadPlanBlock =
  | Readonly<{ kind: 'create'; title: string; plan: LeadPlan }>
  | Readonly<{ kind: 'patch'; artifact: string; revision: number; ops: ReadonlyArray<LeadPlanOp> }>;

export type LeadPlanBlockOutcome =
  Readonly<{ kind: 'ok'; block: LeadPlanBlock }> | Readonly<{ kind: 'invalid'; reason: string }>;

type FieldsParams = {
  readonly fields: Readonly<Record<string, unknown>>;
};

type StepParams = {
  readonly value: unknown;
};

type StepOutcome =
  Readonly<{ kind: 'ok'; step: LeadPlanStep }> | Readonly<{ kind: 'invalid'; reason: string }>;

type ReasonParams = {
  readonly reason: string;
};

const invalidStep = ({ reason }: ReasonParams): StepOutcome => ({ kind: 'invalid', reason });

const afterOf = ({ value }: StepParams): ReadonlyArray<string> =>
  Array.isArray(value)
    ? value.flatMap((entry) => {
        const id = clippedTextOf({ value: entry, max: 40 });
        return id === null ? [] : [id];
      })
    : [];

const planStepOf = ({ value }: StepParams): StepOutcome => {
  if (!isRecord(value)) {
    return invalidStep({ reason: 'a step is not an object' });
  }
  const id = clippedTextOf({ value: value['id'], max: 40 });
  if (id === null || !LEAD_PLAN_ID_PATTERN.test(id)) {
    return invalidStep({
      reason: 'a step id is a number with an optional letter, like "1" or "3a"',
    });
  }
  const title = clippedTextOf({ value: value['title'], max: LEAD_PLAN_TITLE_CHARS });
  const task = clippedTextOf({ value: value['task'], max: LEAD_PLAN_TASK_CHARS });
  if (title === null || task === null) {
    return invalidStep({ reason: `step ${id} needs a "title" and a "task"` });
  }
  return { kind: 'ok', step: { id, title, task, after: afterOf({ value: value['after'] }) } };
};

type StepsParams = {
  readonly value: unknown;
};

type StepsOutcome =
  | Readonly<{ kind: 'ok'; steps: ReadonlyArray<LeadPlanStep> }>
  | Readonly<{ kind: 'invalid'; reason: string }>;

const planStepsOf = ({ value }: StepsParams): StepsOutcome => {
  if (!Array.isArray(value)) {
    return { kind: 'invalid', reason: 'the steps are not a list' };
  }
  if (value.length > LEAD_PLAN_STEPS_MAX) {
    return { kind: 'invalid', reason: `a plan holds at most ${LEAD_PLAN_STEPS_MAX} steps` };
  }
  const steps: LeadPlanStep[] = [];
  for (const entry of value) {
    const outcome = planStepOf({ value: entry });
    if (outcome.kind === 'invalid') {
      return outcome;
    }
    steps.push(outcome.step);
  }
  return { kind: 'ok', steps };
};

type OpOutcome =
  Readonly<{ kind: 'ok'; op: LeadPlanOp }> | Readonly<{ kind: 'invalid'; reason: string }>;

const opOf = ({ value }: StepParams): OpOutcome => {
  if (!isRecord(value)) {
    return { kind: 'invalid', reason: 'a patch entry is not an object' };
  }
  if (value['op'] === 'add') {
    const step = planStepOf({ value });
    return step.kind === 'ok' ? { kind: 'ok', op: { op: 'add', step: step.step } } : step;
  }
  const id = clippedTextOf({ value: value['step'], max: 40 });
  if (id === null) {
    return { kind: 'invalid', reason: 'a split or drop names its "step"' };
  }
  if (value['op'] === 'split') {
    const into = planStepsOf({ value: value['into'] });
    return into.kind === 'ok'
      ? { kind: 'ok', op: { op: 'split', step: id, into: into.steps } }
      : into;
  }
  if (value['op'] === 'drop') {
    const reason = clippedTextOf({ value: value['reason'], max: LEAD_PLAN_REASON_CHARS }) ?? '';
    return { kind: 'ok', op: { op: 'drop', step: id, reason } };
  }
  return { kind: 'invalid', reason: '"op" is one of add, split, drop' };
};

const patchOf = ({ fields }: FieldsParams): LeadPlanBlockOutcome => {
  const artifact = clippedTextOf({ value: fields['artifact'], max: 200 });
  const revision = fields['revision'];
  const entries = fields['patch'];
  if (
    artifact === null ||
    typeof revision !== 'number' ||
    !Number.isInteger(revision) ||
    revision < 1 ||
    !Array.isArray(entries) ||
    entries.length === 0
  ) {
    return { kind: 'invalid', reason: `write a plan change as ${LEAD_PLAN_PATCH_SHAPE}` };
  }
  const ops: LeadPlanOp[] = [];
  for (const entry of entries) {
    const outcome = opOf({ value: entry });
    if (outcome.kind === 'invalid') {
      return outcome;
    }
    ops.push(outcome.op);
  }
  return { kind: 'ok', block: { kind: 'patch', artifact, revision, ops } };
};

const createOf = ({ fields }: FieldsParams): LeadPlanBlockOutcome => {
  const title = clippedTextOf({ value: fields['title'], max: LEAD_PLAN_TITLE_CHARS });
  const approach = clippedTextOf({ value: fields['approach'], max: LEAD_PLAN_APPROACH_CHARS });
  if (title === null || approach === null) {
    return { kind: 'invalid', reason: `write a plan as ${LEAD_PLAN_CREATE_SHAPE}` };
  }
  const steps = planStepsOf({ value: fields['steps'] });
  if (steps.kind === 'invalid') {
    return steps;
  }
  const refusal = leadPlanCreateRefusal({ steps: steps.steps });
  if (refusal !== null) {
    return { kind: 'invalid', reason: refusal };
  }
  return {
    kind: 'ok',
    block: { kind: 'create', title, plan: { approach, steps: steps.steps } },
  };
};

export const parseLeadPlanBlock = ({ fields }: FieldsParams): LeadPlanBlockOutcome =>
  fields['artifact'] === undefined && fields['patch'] === undefined
    ? createOf({ fields })
    : patchOf({ fields });
