import type { VoiceHistoryStatus } from '@goodboy/types';
import type { Plan } from '../commands/plan';
import type { VoiceTurnEntry, VoiceHistoryStepEntry } from '../../store/slices/voice/state';
import { answerOfPlan } from './answerOfPlan';
import { historyOutcomeOf } from './historyOutcomeOf';
import { turnEntryOf } from './turnEntryOf';

type Params = {
  readonly plan: Plan;
  readonly createdAt: string;
  readonly previous?: VoiceTurnEntry | undefined;
  readonly meta?: TurnMeta;
};

type TurnMeta = Pick<VoiceTurnEntry, 'threadId' | 'workspaceId' | 'place' | 'origin'>;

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

export const historyEntryOf = ({ plan, createdAt, previous, meta }: Params): VoiceTurnEntry => {
  const steps: ReadonlyArray<VoiceHistoryStepEntry> = plan.steps.map((step) => {
    const asked = step.askedText ?? step.askedQuestion;
    return {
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
      ...(asked === undefined ? {} : { askedText: asked }),
    };
  });
  const status = historyStatusOf({ plan });
  const headline = status === 'done' ? answerOfPlan({ plan })?.answer.headline : undefined;
  return turnEntryOf({
    id: plan.id,
    said: plan.utterance,
    languages: plan.language === null ? [] : [plan.language],
    source: plan.source,
    outcome: headline ?? historyOutcomeOf({ status, steps }),
    status,
    steps,
    createdAt,
    ...(meta ?? {}),
    ...(previous === undefined
      ? {}
      : {
          threadId: previous.threadId,
          workspaceId: previous.workspaceId,
          origin: previous.origin,
          place: previous.place,
          isTainted: previous.isTainted,
          items: previous.items,
        }),
  });
};
