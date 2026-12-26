import type { OpenQuestionId } from '@goodboy/types';

type StartParams = {
  readonly questionId: OpenQuestionId;
  readonly run: () => void;
};

type CancelParams = {
  readonly questionId: OpenQuestionId;
};

export const HOLD_MS = 5_000;

const timers = new Map<OpenQuestionId, ReturnType<typeof setTimeout>>();

const endTimer = ({ questionId }: CancelParams): void => {
  const timer = timers.get(questionId);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(questionId);
  }
};

export const holdTimers = {
  start: ({ questionId, run }: StartParams): void => {
    endTimer({ questionId });
    timers.set(questionId, setTimeout(run, HOLD_MS));
  },
  cancel: endTimer,
};
