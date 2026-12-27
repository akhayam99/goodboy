import { answerDraft } from '../../../../features/context/answerDraft';
import type { SliceDeps } from '../../../slice-types';
import type { HeldAnswer } from './heldAnswer';
import { removeHeldAnswer } from './removeHeldAnswer';

type Params = SliceDeps & {
  readonly entry: HeldAnswer;
};

export const releaseHeldAnswer = ({ set, get, entry }: Params): boolean => {
  const { questionId, sessionId, heldAtMs } = entry;
  const known = get().heldAnswers.find((held) => held.questionId === questionId);
  if (known?.phase !== 'held' || known.heldAtMs !== heldAtMs) {
    return false;
  }
  removeHeldAnswer({ set, questionId });
  answerDraft.takeBack({ questionId, ticks: entry.ticks });
  set({ undoneAnswer: { questionId, sessionId, atMs: Date.now() } });
  return true;
};
