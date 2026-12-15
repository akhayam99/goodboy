import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const branchNamesOf = ({ state, sessionId }: Params): ReadonlyArray<string> => {
  const names = (state.sessionMounts[sessionId] ?? []).map((mount) => mount.branch);
  const recorded = state.sessionBranches[sessionId];
  const all = recorded === undefined ? names : [...names, recorded];
  return [...new Set(all.filter((name) => name.length > 0))];
};
