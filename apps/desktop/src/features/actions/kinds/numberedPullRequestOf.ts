import type { MountId, PullRequestState, SessionId } from '@goodboy/types';
import { selectActiveProjectPrs } from '../../../store/slices/github/activeProjectPrs';
import type { SessionRepo } from '../../../store/slices/worktrees/resolveSessionRepo';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly repo: SessionRepo | null;
  readonly number: number;
};

type ScopeParams = Omit<Params, 'number'>;

const prScopeCandidatesOf = ({
  state,
  sessionId,
  mountId,
  repo,
}: ScopeParams): ReadonlyArray<PullRequestState> => {
  if (mountId === null) {
    return selectActiveProjectPrs({ state, sessionId });
  }
  return [
    ...(state.mountGithub[mountId]?.prs ?? []),
    ...(repo === null ? [] : (state.sessionProjectPrs[sessionId]?.[repo.projectId] ?? [])),
  ];
};

export const numberedPullRequestOf = ({ number, ...scope }: Params): PullRequestState | null =>
  prScopeCandidatesOf(scope).find((candidate) => candidate.number === number) ?? null;
