import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { turnAgentsOf } from '../chat/turnAgentsOf';

type Params = {
  readonly view: AutoTreeView;
  readonly delegationId: string | null;
  readonly askedAtMs: number | null;
};

export const placedBeforeOf = ({ view, delegationId, askedAtMs }: Params): number | null => {
  if (askedAtMs === null || delegationId === null) {
    return askedAtMs;
  }
  const group = turnAgentsOf({ view }).find((turn) => turn.spawnedIds.has(delegationId));
  return group === undefined ? askedAtMs : Math.max(askedAtMs, group.beforeMs);
};
