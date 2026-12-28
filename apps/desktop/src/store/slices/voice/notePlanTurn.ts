import { unquotedOf } from '../../../features/commands/unquotedOf';
import { keptTurnOf } from '../../../features/voice/thread/keptTurnOf';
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
  const threadId = run.threadId ?? null;
  if (workspaceId === null || threadId === null || plan === null || plan.id !== planId) {
    return;
  }
  if (plan.status !== 'done' && plan.status !== 'failed') {
    return;
  }
  const outcome = plan.steps.reduce(
    (text, step) => unquotedOf({ text, quoted: step.quoted }),
    state.voiceTurns[planId]?.outcome ?? plan.status,
  );
  const memory = turnMemoryOf({ items: [], plan });
  await state.recordVoiceTurn({
    workspaceId,
    threadId,
    turn: keptTurnOf({
      plan,
      isMailRead: run.isMailRead?.() === true,
      turn: {
        id: planId,
        said: plan.utterance,
        headline: memory.answer ?? outcome,
        isTainted: run.isTainted?.() === true,
        outcome,
        refs: run.ports.focusOf({ plan, state }),
        ...memory,
      },
    }),
  });
};
