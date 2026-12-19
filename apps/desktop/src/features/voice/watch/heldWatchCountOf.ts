import type { AppStore } from '../../../store/store';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';
import { watchStateOf } from './watchStateOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

export const heldWatchCountOf = ({ state, now }: Params): number => {
  const workspaceId = voiceWorkspaceOf({ state });
  if (workspaceId === null) {
    return 0;
  }
  return Object.values(state.voiceWatches).filter((watch) => {
    if (watch.workspaceId !== workspaceId || watch.state !== 'waiting') {
      return false;
    }
    return (
      Date.parse(watch.expiresAt) <= now ||
      watchStateOf({ state, condition: watch.condition }).isMet
    );
  }).length;
};
