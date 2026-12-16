import type { SessionId } from '@goodboy/types';
import { sessionOrderFromStore } from '../../../store/slices/session-view/sessionOrderFromStore';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly from: SessionId | undefined;
  readonly delta: number;
};

export const sessionStepTargetOf = ({ state, from, delta }: Params): SessionId | null => {
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null) {
    return null;
  }
  const order = sessionOrderFromStore({ state, workspaceId });
  const index = from === undefined ? -1 : order.indexOf(from);
  if (index === -1) {
    return (delta >= 0 ? order[0] : order[order.length - 1]) ?? null;
  }
  return order[index + delta] ?? null;
};
