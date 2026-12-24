import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { withinLimit } from './withinLimit';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

const MAX_AGE_MS = 60_000;

export const loadRepoFacts = async ({ state, workspaceId }: Params): Promise<void> => {
  const checkedAt = state.repoCheckedAt[workspaceId];
  if (checkedAt !== undefined && Date.now() - checkedAt <= MAX_AGE_MS) {
    return;
  }
  await Promise.allSettled([
    withinLimit({ read: state.checkRepoDivergence({ workspaceId, maxAgeMs: MAX_AGE_MS }) }),
  ]);
};
