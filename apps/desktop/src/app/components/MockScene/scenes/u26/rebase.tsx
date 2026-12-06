import { RebaseAllScene } from './RebaseAllScene';
import { RebaseConflictScene } from './RebaseConflictScene';

export const U26_REBASE_SCENES = {
  'u26-rebase-conflict-light': () => <RebaseConflictScene theme="light" />,
  'u26-rebase-all-running-dark': () => <RebaseAllScene theme="dark" stage="running" />,
};
