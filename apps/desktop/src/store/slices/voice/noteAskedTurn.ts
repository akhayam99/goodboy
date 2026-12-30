import { VOICE_MEMORY_LIMITS } from '@goodboy/core/voice';
import type { PrivateReadId } from '../../../features/voice/privateReads/privateReadTypes';
import { keptTurnOf } from '../../../features/voice/thread/keptTurnOf';
import { turnMemoryOf } from '../../../features/voice/thread/turnMemoryOf';
import type { PlanRun } from './planPorts';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly planId: string;
  readonly run: PlanRun;
  readonly question: string;
  readonly options: ReadonlyArray<string>;
};

const ASKED_BACK = 'Asked back';
const READ_OF_AREA: ReadonlyMap<string, PrivateReadId> = new Map([
  ['mail', 'mail'],
  ['team', 'threads'],
]);

export const noteAskedTurn = async ({
  get,
  planId,
  run,
  question,
  options,
}: Params): Promise<void> => {
  const state = get();
  const plan = state.voicePlan;
  const threadId = run.threadId ?? null;
  if (run.workspaceId === null || threadId === null || plan === null || plan.id !== planId) {
    return;
  }
  const reads = run.privateReads?.() ?? [];
  const named = plan.steps.flatMap(({ commandId }) => {
    const read = READ_OF_AREA.get(commandId.split('.')[0] ?? '');
    return read === undefined ? [] : [read];
  });
  await state.recordVoiceTurn({
    workspaceId: run.workspaceId,
    threadId,
    turn: keptTurnOf({
      plan,
      reads: [...new Set([...reads, ...named])],
      turn: {
        id: planId,
        said: plan.utterance,
        headline: question,
        isTainted: run.isTainted?.() === true,
        outcome: ASKED_BACK,
        refs: [],
        asked: { question, options: options.slice(0, VOICE_MEMORY_LIMITS.options), picked: null },
        ...turnMemoryOf({ items: [], plan }),
      },
    }),
  });
};
