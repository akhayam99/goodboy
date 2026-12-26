import type { SliceDeps } from '../../../slice-types';
import { startingAnswers } from '../startingAnswers';
import { savingAnswers } from './sendHeldAnswer';

const SAVE_LIMIT_MS = 2_000;

export const settleHeldAnswers = ({ get }: Pick<SliceDeps, 'get'>) => {
  return async (): Promise<void> => {
    for (const { questionId } of get().heldAnswers) {
      void get().sendHeldAnswer({ questionId });
    }
    const saves = savingAnswers();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const limit = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, SAVE_LIMIT_MS);
    });
    await Promise.race([Promise.all(saves).then(startingAnswers.whenDecided), limit]);
    if (timer !== null) {
      clearTimeout(timer);
    }
  };
};
