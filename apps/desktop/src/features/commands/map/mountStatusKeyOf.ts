import type { SessionMountView } from '@goodboy/types';
import { worktreeStatusKey } from '../../../store/runtime/worktreeStatuses/cache';
import type { AppStore } from '../../../store/store';
import { worktreeStatusTargetsOf } from '../../session/worktreeStatusTargetsOf';

type Params = {
  readonly state: AppStore;
  readonly view: SessionMountView;
};

export type MountStatusKey = {
  readonly key: string;
  readonly worktreePath: string;
  readonly baseBranch: string | null;
};

export const mountStatusKeyOf = ({ state, view }: Params): MountStatusKey | null => {
  const [target] = worktreeStatusTargetsOf({ mounts: [view], projects: state.projects });
  if (target === undefined) {
    return null;
  }
  return {
    key: worktreeStatusKey(target),
    worktreePath: target.worktreePath,
    baseBranch: target.baseBranch ?? null,
  };
};
