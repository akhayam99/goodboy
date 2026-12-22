import type { PrDetail, PullRequestState, SessionId } from '@goodboy/types';
import { sessionMountViews } from '../../../store/slices/project-mounts/mountRowModel';
import type { AppState, SessionGithubState } from '../../../store/types';

type Params = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly github: Pick<SessionGithubState, 'detail'> | null;
  readonly pr: PullRequestState | null;
};

export const pullRequestDetailOf = ({ state, sessionId, github, pr }: Params): PrDetail | null => {
  if (pr === null) {
    return null;
  }
  return (
    [
      github?.detail ?? null,
      ...sessionMountViews({ state, sessionId }).map(
        (view) => state.mountGithub[view.id]?.detail ?? null,
      ),
    ].find((candidate) => candidate !== null && candidate.prNumber === pr.number) ?? null
  );
};
