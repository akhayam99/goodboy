import {
  githubPullRequestPort,
  type AutoMergeNow,
  type PullRequestPort,
} from '@goodboy/core/review-source';
import { brandId, type MountId } from '@goodboy/types';
import { tauriGhRunner } from '../../../features/integrations/github/github';
import type { AppStore } from '../../store';
import { projectById } from '../../slices/projects/projectIndex';
import { pullRequestPortFor } from '../../slices/review-source/pullRequestPortFor';
import { requestHostOf } from '../../slices/review-source/requestHostOf';
import type { AutoMergeTargetParams, AutoPorts } from '../auto/ports';

const NO_PORT = 'Goodboy could not reach the host of this pull request.';

type Params = {
  readonly getState: () => AppStore;
};

type PortParams = Params & AutoMergeTargetParams;

const portOf = ({
  getState,
  sessionId,
  mountId: rawMountId,
  number,
  projectId,
  url,
}: PortParams): PullRequestPort => {
  const mountId = brandId<MountId>({ value: rawMountId });
  const host = requestHostOf({ state: getState(), sessionId, mountId });
  const port = pullRequestPortFor({ get: getState, sessionId, mountId, prNumber: number, host });
  if (port !== null) {
    return port;
  }
  const project = projectById(getState().projects, projectId);
  if (project === undefined || url === null) {
    throw new Error(NO_PORT);
  }
  return githubPullRequestPort({
    runner: tauriGhRunner,
    repo: '',
    prNumber: number,
    prUrl: url,
    options: { cwd: project.rootPath, workspaceId: project.workspaceId, projectId: project.id },
  });
};

export const runAutoMergePorts = ({
  getState,
}: Params): Pick<AutoPorts, 'readAutoMerge' | 'cancelAutoMerge'> => ({
  readAutoMerge: async ({ sessionId, mountId, number, projectId, url }): Promise<AutoMergeNow> => {
    const { readAutoMerge } = portOf({
      getState,
      sessionId,
      mountId,
      number,
      projectId,
      url,
    });
    if (readAutoMerge === undefined) {
      throw new Error(NO_PORT);
    }
    return readAutoMerge();
  },
  cancelAutoMerge: async ({ sessionId, mountId, number, projectId, url }): Promise<void> => {
    const { cancelAutoMerge } = portOf({
      getState,
      sessionId,
      mountId,
      number,
      projectId,
      url,
    });
    if (cancelAutoMerge === undefined) {
      throw new Error(NO_PORT);
    }
    await cancelAutoMerge();
  },
});
