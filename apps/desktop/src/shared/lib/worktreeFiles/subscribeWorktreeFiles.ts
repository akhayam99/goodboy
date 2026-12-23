import { startPoll } from '../usePoll/startPoll';
import { worktreeFileListeners } from './listeners';
import type { WorktreeFilesListener } from './types';

const POLL_MS = 5_000;

let stopTimer: (() => void) | null = null;

const tickAll = (): void => {
  Array.from(worktreeFileListeners.values()).forEach((listeners) => {
    Array.from(listeners).forEach((listener) => listener({ source: 'poll' }));
  });
};

const startTimer = (): void => {
  if (stopTimer !== null || typeof document === 'undefined') {
    return;
  }
  stopTimer = startPoll({ run: tickAll, everyMs: POLL_MS, gate: 'visible', isImmediate: false });
};

const stopTimerWhenIdle = (): void => {
  if (stopTimer === null || worktreeFileListeners.size > 0) {
    return;
  }
  stopTimer();
  stopTimer = null;
};

type Params = {
  readonly worktreePath: string;
  readonly listener: WorktreeFilesListener;
};

export const subscribeWorktreeFiles = ({ worktreePath, listener }: Params): (() => void) => {
  const listeners = worktreeFileListeners.get(worktreePath) ?? new Set<WorktreeFilesListener>();
  listeners.add(listener);
  worktreeFileListeners.set(worktreePath, listeners);
  startTimer();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      worktreeFileListeners.delete(worktreePath);
    }
    stopTimerWhenIdle();
  };
};
