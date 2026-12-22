import type { MountId, SessionId } from '@goodboy/types';
import type { AppState, MountGithubState } from '../../store/types';
import type { MountRequestState } from '../../store/slices/mount-request/state';
import type { FactRead } from './factRead';
import { readHostOf } from './readHostOf';

type FetchFacts = {
  readonly isFetched: boolean;
  readonly isLoading: boolean;
  readonly hasFailed: boolean;
};

type FetchParams = {
  readonly fetch: FetchFacts | null;
};

const fetchReadOf = ({ fetch }: FetchParams): FactRead | null => {
  if (fetch === null) {
    return null;
  }
  if (fetch.isFetched) {
    return 'read';
  }
  if (fetch.hasFailed && !fetch.isLoading) {
    return 'failed';
  }
  return 'reading';
};

type GithubFactsParams = {
  readonly github: MountGithubState | undefined;
};

const githubFactsOf = ({ github }: GithubFactsParams): FetchFacts | null =>
  github === undefined
    ? null
    : {
        isFetched: github.fetchedAt !== null,
        isLoading: github.loading,
        hasFailed: github.failedAt !== null || github.error !== null,
      };

type RequestFactsParams = {
  readonly request: MountRequestState | undefined;
};

const requestFactsOf = ({ request }: RequestFactsParams): FetchFacts | null =>
  request === undefined
    ? null
    : {
        isFetched: request.fetchedAt !== null,
        isLoading: request.loading,
        hasFailed: request.failedAt != null || request.error !== null,
      };

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export const mountRemoteReadOf = ({ state, sessionId, mountId }: Params): FactRead => {
  const isOfflineGithub =
    state.githubStatus?.available === false &&
    readHostOf({ state, sessionId, mountId }) === 'github';
  if (isOfflineGithub) {
    return 'read';
  }
  const reads = [
    fetchReadOf({ fetch: githubFactsOf({ github: state.mountGithub?.[mountId] }) }),
    fetchReadOf({ fetch: requestFactsOf({ request: state.mountRequests?.[mountId] }) }),
  ].filter((read): read is FactRead => read !== null);
  if (reads.includes('read')) {
    return 'read';
  }
  if (reads.includes('reading') || reads.length === 0) {
    return 'reading';
  }
  return 'failed';
};
