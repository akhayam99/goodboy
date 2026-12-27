import { tauriDatabase } from '../../../shared/lib/db';
import { NOTHING_CHANGED } from '../../../store/slices/notifications/errorRecovery';
import { moveAutoRestingPhase } from '../../auto/moveAutoRestingPhase';
import type { ActionEnv, ActionRunOutcome } from '../types';
import type { AgentFacts } from './agent';

type Params = {
  readonly facts: AgentFacts;
  readonly env: ActionEnv;
};

export const markLeadDone = async ({ facts, env }: Params): Promise<ActionRunOutcome> => {
  const rest = facts.autoRest;
  if (rest === null || rest.phase === 'finished') {
    return 'unchanged';
  }
  const from = rest.phase;
  try {
    await moveAutoRestingPhase({
      db: tauriDatabase,
      treeId: rest.treeId,
      from,
      to: 'finished',
      nowMs: Date.now(),
    });
  } catch (error) {
    await env.getState().reportError({
      recovery: NOTHING_CHANGED,
      title: "Couldn't mark the Lead done",
      error,
      sessionId: facts.sessionId,
    });
    return 'unchanged';
  }
  await env.getState().loadAutoTrees({ sessionId: facts.sessionId });
  env.getState().undoable({
    isSilent: true,
    showToast: env.showToast,
    title: 'Lead done',
    message: 'Write to the Lead to reopen it.',
    undo: async () => {
      await moveAutoRestingPhase({
        db: tauriDatabase,
        treeId: rest.treeId,
        from: 'finished',
        to: from,
        nowMs: Date.now(),
      });
      await env.getState().loadAutoTrees({ sessionId: facts.sessionId });
    },
  });
  return 'done';
};
