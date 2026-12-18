export const LEAD_PLAN_STEPS_MAX = 20;
export const LEAD_PLAN_STEPS_MIN = 2;
export const LEAD_PLAN_TITLE_CHARS = 120;
export const LEAD_PLAN_TASK_CHARS = 600;
export const LEAD_PLAN_APPROACH_CHARS = 600;
export const LEAD_PLAN_REASON_CHARS = 160;
export const LEAD_PLAN_ID_PATTERN = /^\d{1,3}[a-z]?$/;

export type LeadPlanStep = Readonly<{
  id: string;
  title: string;
  task: string;
  after: ReadonlyArray<string>;
}>;

export type LeadPlanDropped = Readonly<{
  id: string;
  title: string;
  reason: string;
}>;

export type LeadPlan = Readonly<{
  approach: string;
  steps: ReadonlyArray<LeadPlanStep>;
  dropped?: ReadonlyArray<LeadPlanDropped>;
}>;

export type LeadPlanOp =
  | Readonly<{ op: 'add'; step: LeadPlanStep }>
  | Readonly<{ op: 'split'; step: string; into: ReadonlyArray<LeadPlanStep> }>
  | Readonly<{ op: 'drop'; step: string; reason: string }>;

export type LeadPlanChange =
  | Readonly<{ kind: 'added'; id: string }>
  | Readonly<{ kind: 'split'; id: string; into: ReadonlyArray<string> }>
  | Readonly<{ kind: 'dropped'; id: string; reason: string }>;

export type LeadPlanPatchOutcome =
  | Readonly<{ kind: 'ok'; plan: LeadPlan; changes: ReadonlyArray<LeadPlanChange> }>
  | Readonly<{ kind: 'refused'; message: string }>;

type PatchParams = {
  readonly plan: LeadPlan;
  readonly ops: ReadonlyArray<LeadPlanOp>;
  readonly lockedIds: ReadonlyArray<string>;
  readonly liveIds: ReadonlyArray<string>;
};

type StepsParams = {
  readonly steps: ReadonlyArray<LeadPlanStep>;
};

type RefusedParams = {
  readonly message: string;
};

const planRefusalOf = ({ message }: RefusedParams): LeadPlanPatchOutcome => ({
  kind: 'refused',
  message,
});

type HasStepParams = StepsParams & {
  readonly id: string;
};

const hasStep = ({ steps, id }: HasStepParams): boolean => steps.some((step) => step.id === id);

type IdsParams = {
  readonly steps: ReadonlyArray<LeadPlanStep>;
};

export const leadPlanIdsOf = ({ steps }: IdsParams): ReadonlyArray<string> =>
  steps.map((step) => step.id);

type UnknownAfterParams = StepsParams & {
  readonly step: LeadPlanStep;
};

const unknownAfterOf = ({ steps, step }: UnknownAfterParams): string | null =>
  step.after.find((id) => !hasStep({ steps, id }) || id === step.id) ?? null;

type AddParams = {
  readonly steps: ReadonlyArray<LeadPlanStep>;
  readonly step: LeadPlanStep;
};

const addedStep = ({ steps, step }: AddParams): ReadonlyArray<LeadPlanStep> | string => {
  if (hasStep({ steps, id: step.id })) {
    return `step ${step.id} already exists`;
  }
  if (steps.length >= LEAD_PLAN_STEPS_MAX) {
    return `a plan holds at most ${LEAD_PLAN_STEPS_MAX} steps`;
  }
  const unknown = unknownAfterOf({ steps, step });
  if (unknown !== null) {
    return `step ${step.id} comes after ${unknown}, which is not a step of this plan`;
  }
  return [...steps, step];
};

type SplitParams = {
  readonly steps: ReadonlyArray<LeadPlanStep>;
  readonly id: string;
  readonly into: ReadonlyArray<LeadPlanStep>;
  readonly lockedIds: ReadonlyArray<string>;
};

const splitSteps = ({
  steps,
  id,
  into,
  lockedIds,
}: SplitParams): ReadonlyArray<LeadPlanStep> | string => {
  const parent = steps.find((step) => step.id === id);
  if (parent === undefined) {
    return `step ${id} is not a step of this plan`;
  }
  if (lockedIds.includes(id)) {
    return `step ${id} has an agent already, so it cannot be split`;
  }
  if (into.length < 2) {
    return `splitting ${id} needs at least 2 steps`;
  }
  const rest = steps.filter((step) => step.id !== id);
  const taken = into.find(
    (step, index) =>
      hasStep({ steps: rest, id: step.id }) ||
      step.id === id ||
      into.findIndex((other) => other.id === step.id) !== index,
  );
  if (taken !== undefined) {
    return `step ${taken.id} already exists`;
  }
  if (rest.length + into.length > LEAD_PLAN_STEPS_MAX) {
    return `a plan holds at most ${LEAD_PLAN_STEPS_MAX} steps`;
  }
  const intoIds = into.map((step) => step.id);
  const filled = into.map((step) => ({
    ...step,
    after: step.after.length === 0 ? parent.after : step.after,
  }));
  const index = steps.findIndex((step) => step.id === id);
  const remapped = steps.map((step) => ({
    ...step,
    after: step.after.flatMap((target) => (target === id ? intoIds : [target])),
  }));
  return [...remapped.slice(0, index), ...filled, ...remapped.slice(index + 1)];
};

type DropParams = {
  readonly steps: ReadonlyArray<LeadPlanStep>;
  readonly id: string;
  readonly reason: string;
  readonly lockedIds: ReadonlyArray<string>;
  readonly liveIds: ReadonlyArray<string>;
};

const droppedStep = ({
  steps,
  id,
  reason,
  lockedIds,
  liveIds,
}: DropParams): ReadonlyArray<LeadPlanStep> | string => {
  const gone = steps.find((step) => step.id === id);
  if (gone === undefined) {
    return `step ${id} is not a step of this plan`;
  }
  if (liveIds.includes(id)) {
    return `step ${id} has an agent still working, so it cannot be dropped`;
  }
  if (lockedIds.includes(id) && reason.trim() === '') {
    return `step ${id} has settled agents, so dropping it needs a reason`;
  }
  if (steps.length <= 1) {
    return 'a plan keeps at least one step';
  }
  return steps
    .filter((step) => step.id !== id)
    .map((step) => ({
      ...step,
      after: step.after.flatMap((target) => (target === id ? gone.after : [target])),
    }));
};

type DedupeParams = {
  readonly step: LeadPlanStep;
};

const dedupedAfter = ({ step }: DedupeParams): LeadPlanStep => ({
  ...step,
  after: step.after.filter((id, index) => step.after.indexOf(id) === index && id !== step.id),
});

type OpParams = {
  readonly steps: ReadonlyArray<LeadPlanStep>;
  readonly op: LeadPlanOp;
  readonly lockedIds: ReadonlyArray<string>;
  readonly liveIds: ReadonlyArray<string>;
};

const stepsAfterOp = ({
  steps,
  op,
  lockedIds,
  liveIds,
}: OpParams): ReadonlyArray<LeadPlanStep> | string => {
  if (op.op === 'add') {
    return addedStep({ steps, step: op.step });
  }
  if (op.op === 'split') {
    return splitSteps({ steps, id: op.step, into: op.into, lockedIds });
  }
  return droppedStep({ steps, id: op.step, reason: op.reason, lockedIds, liveIds });
};

type ChangeOfParams = {
  readonly op: LeadPlanOp;
};

const changeOf = ({ op }: ChangeOfParams): LeadPlanChange => {
  if (op.op === 'add') {
    return { kind: 'added', id: op.step.id };
  }
  if (op.op === 'split') {
    return { kind: 'split', id: op.step, into: op.into.map((step) => step.id) };
  }
  return { kind: 'dropped', id: op.step, reason: op.reason };
};

export const applyLeadPlanPatch = ({
  plan,
  ops,
  lockedIds,
  liveIds,
}: PatchParams): LeadPlanPatchOutcome => {
  let steps = plan.steps;
  const changes: LeadPlanChange[] = [];
  const dropped: LeadPlanDropped[] = [...(plan.dropped ?? [])];
  for (const op of ops) {
    const next = stepsAfterOp({ steps, op, lockedIds, liveIds });
    if (typeof next === 'string') {
      return planRefusalOf({ message: next });
    }
    if (op.op === 'drop') {
      const gone = steps.find((step) => step.id === op.step);
      dropped.push({ id: op.step, title: gone?.title ?? '', reason: op.reason.trim() });
    }
    steps = next.map((step) => dedupedAfter({ step }));
    changes.push(changeOf({ op }));
  }
  return {
    kind: 'ok',
    plan: { ...plan, steps, ...(dropped.length === 0 ? {} : { dropped }) },
    changes,
  };
};

type VisitParams = { readonly id: string };

const leadPlanCycleOf = ({ steps }: StepsParams): string | null => {
  const done = new Set<string>();
  const walking = new Set<string>();
  const visit = ({ id }: VisitParams): string | null => {
    if (done.has(id)) {
      return null;
    }
    if (walking.has(id)) {
      return id;
    }
    walking.add(id);
    const step = steps.find((candidate) => candidate.id === id);
    for (const next of step?.after ?? []) {
      const found = visit({ id: next });
      if (found !== null) {
        return found;
      }
    }
    walking.delete(id);
    done.add(id);
    return null;
  };
  for (const step of steps) {
    const found = visit({ id: step.id });
    if (found !== null) {
      return found;
    }
  }
  return null;
};

type CreateCheckParams = {
  readonly steps: ReadonlyArray<LeadPlanStep>;
};

export const leadPlanCreateRefusal = ({ steps }: CreateCheckParams): string | null => {
  if (steps.length < LEAD_PLAN_STEPS_MIN) {
    return 'a plan needs at least 2 steps. One area of work goes to one agent with no plan';
  }
  if (steps.length > LEAD_PLAN_STEPS_MAX) {
    return `a plan holds at most ${LEAD_PLAN_STEPS_MAX} steps`;
  }
  const duplicate = steps.find(
    (step, index) => leadPlanIdsOf({ steps }).indexOf(step.id) !== index,
  );
  if (duplicate !== undefined) {
    return `step ${duplicate.id} appears twice`;
  }
  const cycle = leadPlanCycleOf({ steps });
  if (cycle !== null) {
    return `step ${cycle} waits for itself through the order of the steps`;
  }
  const unknown = steps.find((step) => unknownAfterOf({ steps, step }) !== null);
  if (unknown !== undefined) {
    return `step ${unknown.id} comes after ${unknownAfterOf({ steps, step: unknown }) ?? ''}, which is not a step of this plan`;
  }
  return null;
};

type ChangesParams = {
  readonly changes: ReadonlyArray<LeadPlanChange>;
};

export const isLeadPlanOnlyDrops = ({ changes }: ChangesParams): boolean =>
  changes.every((change) => change.kind === 'dropped');

export const LEAD_PLAN_OWNER_PREFIX = 'lead-plan-';

export type LeadPlanOwnerIdParams = { readonly artifactId: string };

export const leadPlanOwnerIdOf = ({ artifactId }: LeadPlanOwnerIdParams): string =>
  `${LEAD_PLAN_OWNER_PREFIX}${artifactId}`;

export type IsLeadPlanOwnerParams = { readonly ownerDelegationId: string };

export const isLeadPlanOwner = ({ ownerDelegationId }: IsLeadPlanOwnerParams): boolean =>
  ownerDelegationId.startsWith(LEAD_PLAN_OWNER_PREFIX);
