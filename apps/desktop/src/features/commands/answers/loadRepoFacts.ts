import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

const MAX_AGE_MS = 60_000;
const LIMIT_MS = 3000;

export const loadRepoFacts = async ({ state, workspaceId }: Params): Promise<void> => {
  const checkedAt = state.repoCheckedAt[workspaceId];
  if (checkedAt !== undefined && Date.now() - checkedAt <= MAX_AGE_MS) {
    return;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, LIMIT_MS);
  });
  await Promise.allSettled([
    Promise.race([state.checkRepoDivergence({ workspaceId, maxAgeMs: MAX_AGE_MS }), limit]).finally(
      () => {
        if (timer !== null) {
          clearTimeout(timer);
        }
      },
    ),
  ]);
};
