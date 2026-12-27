import type { OpenQuestionId } from '@goodboy/types';
import type { SliceDeps } from '../../../slice-types';
import type { HeldAnswer } from './heldAnswer';
import { holdTimers } from './holdTimers';

type Params = SliceDeps & {
  readonly questionId: OpenQuestionId;
};

export const claimHeldAnswer = ({ set, get, questionId }: Params): HeldAnswer | null => {
  const entry = get().heldAnswers.find((held) => held.questionId === questionId);
  if (entry?.phase !== 'held') {
    return null;
  }
  holdTimers.cancel({ questionId });
  set((state) => ({
    heldAnswers: state.heldAnswers.map((held) =>
      held.questionId === questionId ? { ...held, phase: 'sending' as const } : held,
    ),
  }));
  return entry;
};
