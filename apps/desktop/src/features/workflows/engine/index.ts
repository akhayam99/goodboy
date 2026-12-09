import { normalizeWorkflowRole } from '@goodboy/core/roles';
import type { Workflow, WorkflowId, WorkspaceId, EffortLevel } from '@goodboy/types';
import type { WorkflowUpsertArgs } from '../workflows';
import type { StepDraft, WorkflowDraft, WorkflowDraftErrors } from './types';

export type { StepDraft, WorkflowDraft, WorkflowDraftErrors } from './types';

const nextKey = (): string => crypto.randomUUID();

type DraftFromWorkflowParams = { readonly workflow: Workflow };

export const draftFromWorkflow = ({ workflow }: DraftFromWorkflowParams): WorkflowDraft => ({
  name: workflow.name,
  description: workflow.description,
  goal: workflow.goal ?? '',
  processText: workflow.processText ?? '',
  entryCheck: workflow.entryCheck ?? '',
  stopRule: workflow.stopRule ?? '',
  thenSuggestId: workflow.thenSuggestId ?? null,
  isOrderKept: workflow.isOrderKept === true,
  origin: workflow.origin ?? 'custom',
  isPreset: workflow.isPreset !== false,
  steps: [...workflow.steps]
    .sort((left, right) => left.ordinal - right.ordinal)
    .map((step) => ({
      key: nextKey(),
      sourceStepId: step.id,
      libraryStepId: step.libraryStepId ?? null,
      role: normalizeWorkflowRole({ role: step.role ?? 'custom' }),
      name: step.name,
      prompt: step.promptPrefix ?? '',
      expectedOutput: step.expectedOutput ?? '',
      provider: step.providerOverride ?? '',
      model: step.modelOverride ?? '',
      effort: (step.effort as EffortLevel | undefined) ?? null,
      verbosity: step.verbosity ?? 'normal',
      size: step.size ?? null,
      orchestratorReason: step.orchestratorReason ?? null,
      routingLock: step.routingLock ?? null,
      routingDecision: step.routingDecision ?? null,
      taskProfile: step.taskProfile ?? null,
    })),
});

type UpsertArgsFromDraftParams = {
  readonly draft: WorkflowDraft;
  readonly workspaceId: WorkspaceId;
  readonly id?: WorkflowId;
};

export const upsertArgsFromDraft = ({
  draft,
  workspaceId,
  id,
}: UpsertArgsFromDraftParams): WorkflowUpsertArgs => ({
  ...(id !== undefined && { id }),
  workspaceId,
  name: draft.name.trim(),
  description: draft.description.trim(),
  ...(draft.goal.trim().length > 0 && { goal: draft.goal.trim() }),
  ...(draft.processText != null &&
    draft.processText.trim() !== '' && { processText: draft.processText.trim() }),
  entryCheck: draft.entryCheck.trim(),
  stopRule: draft.stopRule.trim(),
  thenSuggestId: draft.thenSuggestId,
  isOrderKept: draft.isOrderKept,
  steps: draft.steps.map((step, ordinal) => ({
    ...(step.sourceStepId !== null && { id: step.sourceStepId }),
    ...(step.libraryStepId !== null && { libraryStepId: step.libraryStepId }),
    role: step.role,
    ordinal,
    name: step.name.trim(),
    promptPrefix: step.prompt,
    ...(step.expectedOutput.trim().length > 0 && {
      expectedOutput: step.expectedOutput.trim(),
    }),
    ...(step.provider !== '' && { providerOverride: step.provider }),
    ...(step.model.trim().length > 0 && { modelOverride: step.model.trim() }),
    ...(step.effort !== null && { effort: step.effort }),
    verbosity: step.verbosity,
    ...(step.size !== null && { size: step.size }),
    ...(step.orchestratorReason != null && { orchestratorReason: step.orchestratorReason }),
    ...(step.routingLock !== undefined && { routingLock: step.routingLock }),
    ...(step.routingDecision !== undefined && { routingDecision: step.routingDecision }),
    ...(step.taskProfile !== undefined && { taskProfile: step.taskProfile }),
  })),
  isPreset: draft.isPreset,
  origin: draft.origin,
});

type ValidateDraftParams = { readonly draft: WorkflowDraft };

export const validateDraft = ({ draft }: ValidateDraftParams): WorkflowDraftErrors => {
  const stepNames = Object.fromEntries(
    draft.steps
      .filter((step) => step.name.trim().length === 0)
      .map((step) => [step.key, 'Step name is required']),
  );
  return {
    ...(draft.name.trim().length === 0 && { name: 'Name is required' }),
    ...(draft.steps.length === 0 && { steps: 'Add at least one step' }),
    stepNames,
  };
};

type ReorderStepsParams = {
  readonly steps: ReadonlyArray<StepDraft>;
  readonly from: number;
  readonly to: number;
};

export const reorderSteps = ({ steps, from, to }: ReorderStepsParams): ReadonlyArray<StepDraft> => {
  if (from < 0 || from >= steps.length || to < 0 || to > steps.length || to === from) {
    return steps;
  }
  const next = [...steps];
  const [moved] = next.splice(from, 1);
  if (moved === undefined) {
    return steps;
  }
  next.splice(to > from ? to - 1 : to, 0, moved);
  return next;
};

type AddStepParams = {
  readonly steps: ReadonlyArray<StepDraft>;
  readonly step?: StepDraft;
  readonly atIndex?: number;
};

export const blankStepDraft = (): StepDraft => ({
  key: nextKey(),
  sourceStepId: null,
  libraryStepId: null,
  role: 'custom',
  name: '',
  prompt: '',
  expectedOutput: '',
  provider: '',
  model: '',
  effort: null,
  verbosity: 'normal',
  size: null,
});

export const addStep = ({
  steps,
  step,
  atIndex = steps.length,
}: AddStepParams): ReadonlyArray<StepDraft> => {
  const next = [...steps];
  next.splice(Math.max(0, Math.min(atIndex, next.length)), 0, step ?? blankStepDraft());
  return next;
};

type RemoveStepParams = { readonly steps: ReadonlyArray<StepDraft>; readonly key: string };

export const removeStep = ({ steps, key }: RemoveStepParams): ReadonlyArray<StepDraft> =>
  steps.filter((step) => step.key !== key);

type UpdateStepParams = {
  readonly steps: ReadonlyArray<StepDraft>;
  readonly key: string;
  readonly patch: Partial<StepDraft>;
};

type RoutingResetParams = {
  readonly step: StepDraft;
  readonly patch: Partial<StepDraft>;
};

const routingReset = ({ step, patch }: RoutingResetParams): Partial<StepDraft> => {
  const isSizeChanged = patch.size !== undefined && patch.size !== step.size;
  const isEffortChanged = patch.effort !== undefined && patch.effort !== step.effort;
  if (!isSizeChanged && !isEffortChanged) {
    return {};
  }
  return {
    routingLock: null,
    routingDecision: null,
    ...(isSizeChanged && patch.size !== null && { provider: '' as const, model: '' }),
  };
};

export const updateStep = ({ steps, key, patch }: UpdateStepParams): ReadonlyArray<StepDraft> =>
  steps.map((step) =>
    step.key === key ? { ...step, ...routingReset({ step, patch }), ...patch } : step,
  );

type DuplicateStepParams = {
  readonly steps: ReadonlyArray<StepDraft>;
  readonly key: string;
};

export const duplicateStep = ({ steps, key }: DuplicateStepParams): ReadonlyArray<StepDraft> => {
  const index = steps.findIndex((step) => step.key === key);
  const source = steps[index];
  if (source === undefined) {
    return steps;
  }
  return addStep({
    steps,
    step: { ...source, key: nextKey(), sourceStepId: null },
    atIndex: index + 1,
  });
};
