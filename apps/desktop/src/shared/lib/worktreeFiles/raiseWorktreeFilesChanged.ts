import { worktreeFileListeners } from './listeners';

type Params = {
  readonly worktreePaths: ReadonlyArray<string>;
};

export const raiseWorktreeFilesChanged = ({ worktreePaths }: Params): void => {
  new Set(worktreePaths).forEach((worktreePath) => {
    const listeners = worktreeFileListeners.get(worktreePath);
    if (listeners === undefined) {
      return;
    }
    Array.from(listeners).forEach((listener) => listener({ source: 'write' }));
  });
};
