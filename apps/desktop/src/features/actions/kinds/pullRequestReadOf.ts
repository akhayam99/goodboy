import type { MountId, PullRequestHost, PullRequestState, SessionId } from '@goodboy/types';
import type { FactRead } from '../../../shared/lib/factRead';
import { mountRemoteReadOf } from '../../../shared/lib/mountRemoteReadOf';
import { selectActiveMountId } from '../../../store/slices/project-mounts/selectors';
import type { AppState } from '../../../store/types';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly host: PullRequestHost;
  readonly pr: PullRequestState | null;
};

type FoldParams = {
  readonly reads: ReadonlyArray<FactRead>;
};

const foldReads = ({ reads }: FoldParams): FactRead => {
  if (reads.includes('failed')) {
    return 'failed';
  }
  return reads.includes('reading') ? 'reading' : 'read';
};

type RequestParams = Omit<Params, 'host' | 'pr'>;

const requestReadOf = ({ state, sessionId, mountId }: RequestParams): FactRead => {
  const target = mountId ?? selectActiveMountId({ state, sessionId });
  if (target !== null) {
    return mountRemoteReadOf({ state, sessionId, mountId: target });
  }
  const github = state.sessionGithub[sessionId];
  if (github === undefined || github.fetchedAt !== null) {
    return 'read';
  }
  return github.failedAt !== null || github.error !== null ? 'failed' : 'reading';
};

type ViewerParams = Pick<Params, 'state' | 'host' | 'pr'>;

const viewerReadOf = ({ state, host, pr }: ViewerParams): FactRead => {
  if (pr === null || host !== 'github') {
    return 'read';
  }
  if (state.githubStatus === null) {
    return 'reading';
  }
  return state.githubStatus.user === undefined ? 'failed' : 'read';
};

type AuthorParams = Pick<Params, 'host' | 'pr'> & {
  readonly request: FactRead;
};

const authorReadOf = ({ host, pr, request }: AuthorParams): FactRead => {
  if (pr === null || host !== 'github' || pr.author != null) {
    return 'read';
  }
  return request === 'read' ? 'failed' : request;
};

export const pullRequestReadOf = ({ state, sessionId, mountId, host, pr }: Params): FactRead => {
  const request = requestReadOf({ state, sessionId, mountId });
  return foldReads({
    reads: [request, viewerReadOf({ state, host, pr }), authorReadOf({ host, pr, request })],
  });
};
