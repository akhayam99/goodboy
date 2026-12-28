import type { ProjectId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { projectById } from '../projects/projectIndex';
import { markRepoPull } from './markRepoPull';
import { readRepoDivergence } from './readRepoDivergence';
import type { RepoPull } from './state';
import type { SliceDeps } from '../../slice-types';

const SETTLED_READ_MAX_AGE_MS = 60_000;
const FOLLOWED_PULL_MAX_MS = 5 * 60_000;

type Input = {
  readonly projectId: ProjectId;
  readonly pull: RepoPull | null;
};

export const followRepoPull = ({ set, get }: SliceDeps) => {
  const latestSettle = createLatestOnly();
  const settle = async ({ projectId, pull }: Input): Promise<void> => {
    const project = projectById(get().projects, projectId);
    if (project === undefined) {
      return;
    }
    const claim = latestSettle.claim({ key: projectId });
    const settled = get().repoPull[projectId];
    await readRepoDivergence({ set, get, project, maxAgeMs: SETTLED_READ_MAX_AGE_MS });
    if (!claim.isCurrent() || get().repoPull[projectId] !== settled) {
      return;
    }
    markRepoPull({ set, projectId, pull });
  };
  return async ({ projectId, pull }: Input): Promise<void> => {
    if (projectById(get().projects, projectId) === undefined) {
      return;
    }
    if (pull?.kind !== 'pulling') {
      await settle({ projectId, pull });
      return;
    }
    markRepoPull({ set, projectId, pull });
    setTimeout(() => {
      if (get().repoPull[projectId] === pull) {
        void settle({ projectId, pull: null });
      }
    }, FOLLOWED_PULL_MAX_MS);
  };
};
