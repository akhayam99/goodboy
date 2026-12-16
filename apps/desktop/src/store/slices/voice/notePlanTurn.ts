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
  const described = plan.steps.flatMap((step) => (step.describe === null ? [] : [step.describe]));
  await state.recordVoiceTurn({
    workspaceId,
    turn: {
      id: planId,
      said: plan.utterance,
      headline: described.length === 0 ? plan.utterance : described.join('; '),
      outcome: state.voiceHistory.find((entry) => entry.id === planId)?.outcome ?? plan.status,
      refs: run.ports.focusOf({ plan, state }),
    },
  });
};
