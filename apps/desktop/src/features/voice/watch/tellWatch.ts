import type { VoiceWatchRecord } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { StartPlanParams } from '../../../store/slices/voice/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly get: () => AppStore;
  readonly watch: VoiceWatchRecord;
  readonly plan: StartPlanParams;
};

export const tellWatch = async ({ get, watch, plan }: Params): Promise<void> => {
  try {
    await get().startPlan(plan);
  } catch (error: unknown) {
    console.warn(`a watch could not start its plan: ${formatError(error)}`);
    const open = get().voicePlan;
    const isTold = open?.utterance === plan.utterance && get().voiceTurns[open.id] !== undefined;
    if (!isTold) {
      await get().writeWatchTurn({ watch, line: plan.utterance });
    }
  }
};
