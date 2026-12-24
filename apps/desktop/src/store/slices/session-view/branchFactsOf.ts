import type { SessionId } from '@goodboy/types';
import { gitlabSessionOf } from '../mount-request/requestOf';
import { summarizeMountWork, type MountWorkSummary } from '../project-mounts/mountCompletion';
import {
  sessionRequestFetchOf,
  type SessionRequestFetch,
} from '../review-source/sessionRequestFetchOf';
import { outsideWaitsOf, type OutsideWaits } from './waits/outsideWaitsOf';
import { resolveSessionRequest, type SessionRequest } from './resolveSessionRequest';
import { sessionStageRequestOf, type StageRequest } from './sessionStageRequest';
import type { StageInfoState } from './stageInfoOf';

export type BranchFacts = Readonly<{
  staged: StageRequest | null;
  request: StageRequest | SessionRequest;
  work: MountWorkSummary;
  requestFetch: SessionRequestFetch;
  outside: OutsideWaits;
}>;

type Params = {
  readonly state: StageInfoState;
  readonly sessionId: SessionId;
};

export const branchFactsOf = ({ state, sessionId }: Params): BranchFacts => {
  const staged = sessionStageRequestOf({ state, sessionId });
  return {
    staged,
    request:
      staged ??
      resolveSessionRequest({
        pr: state.sessionGithub[sessionId]?.pr ?? null,
        mr: gitlabSessionOf({ state, sessionId })?.mr ?? null,
      }),
    work: summarizeMountWork({ state, sessionId }),
    requestFetch: sessionRequestFetchOf({ state, sessionId }),
    outside: outsideWaitsOf({ state, sessionId }),
  };
};
