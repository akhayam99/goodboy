import { INBOX_PROVIDERS } from '../../inbox/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export const trackerAsOfOf = ({ state }: Params): number | null => {
  const workspaceId = state.currentWorkspaceId;
  const sources = workspaceId === null ? {} : (state.trackerSources[workspaceId] ?? {});
  const times = INBOX_PROVIDERS.flatMap((provider) => {
    const at = sources[provider]?.fetchedAt;
    return at === undefined ? [] : [at];
  });
  return times.length === 0 ? null : Math.min(...times);
};
