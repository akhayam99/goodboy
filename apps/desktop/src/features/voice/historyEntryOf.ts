import type { VoiceHistoryStatus } from '@goodboy/types';
import type { Plan } from '../commands/plan';
import type { VoiceHistoryEntry, VoiceHistoryStepEntry } from '../../store/slices/voice/state';
import { answerOfPlan } from './answerOfPlan';
import { historyOutcomeOf } from './historyOutcomeOf';

type Params = {
  readonly plan: Plan;
  readonly createdAt: string;
};

type PlanParams = {
  readonly plan: Plan;
};

const historyStatusOf = ({ plan }: PlanParams): VoiceHistoryStatus => {
  if (plan.status === 'running' || plan.status === 'needs') {
    return 'running';
  }
  if (plan.status !== 'done') {
    return plan.status;
  }
  const isAllUndone =
    plan.steps.some((step) => step.status === 'undone') &&
    plan.steps.every((step) => step.status !== 'done' || step.undoId === null);
  return isAllUndone ? 'undone' : 'done';
};

export const historyEntryOf = ({ plan, createdAt }: Params): VoiceHistoryEntry => {
  const steps: ReadonlyArray<VoiceHistoryStepEntry> = plan.steps.map((step) => ({
    index: step.index,
    commandId: step.commandId,
    text: step.describe ?? step.commandId,
    status: step.status,
    reason: step.reason,
    touched: step.outcome?.isOk === true ? step.outcome.touched : [],
    inverse: step.inverse,
    undoId: step.undoId,
    ...(step.restoredText === undefined ? {} : { restoredText: step.restoredText }),
    ...(step.keptNoun === undefined ? {} : { keptNoun: step.keptNoun }),
  }));
  const status = historyStatusOf({ plan });
  const headline = status === 'done' ? answerOfPlan({ plan })?.answer.headline : undefined;
  return {
    id: plan.id,
    said: plan.utterance,
    language: plan.language,
    source: plan.source,
    outcome: headline ?? historyOutcomeOf({ status, steps }),
    status,
    steps,
    createdAt,
  };
};
