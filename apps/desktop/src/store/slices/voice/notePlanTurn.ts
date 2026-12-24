import { unquotedOf } from '../../../features/commands/unquotedOf';
import { answerLineOf } from '../../../features/voice/thread/answerLineOf';
import { turnMemoryOf } from '../../../features/voice/thread/turnMemoryOf';
import type { PlanRun } from './planPorts';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly planId: string;
  readonly run: PlanRun;
};

export const notePlanTurn = async ({ get, planId, run }: Params): Promise<void> => {
  const workspaceId = run.workspaceId;
  const state = get();
  const plan = state.voicePlan;
  if (workspaceId === null || plan === null || plan.id !== planId) {
    return;
  }
  if (plan.status !== 'done' && plan.status !== 'failed') {
    return;
  }
  const outcome = plan.steps.reduce(
    (text, step) => unquotedOf({ text, quoted: step.quoted }),
    state.voiceTurns[planId]?.outcome ?? plan.status,
  );
  const answered = plan.steps.flatMap((step) => {
    const answer = step.outcome !== null && step.outcome.isOk ? step.outcome.answer : undefined;
    return answer === undefined ? [] : [answerLineOf({ answer })];
  });
  await state.recordVoiceTurn({
    workspaceId,
    turn: {
      id: planId,
      said: plan.utterance,
      headline: answered.length === 0 ? outcome : answered.join('; '),
      outcome,
      refs: run.ports.focusOf({ plan, state }),
      isTainted: plan.steps.some((step) => typeof step.quoted === 'string'),
      ...turnMemoryOf({ items: [], plan }),
    },
  });
};
