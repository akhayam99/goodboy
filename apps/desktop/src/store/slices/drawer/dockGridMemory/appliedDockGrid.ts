import type { SessionId } from '@goodboy/types';
import type { LatestClaim } from '../../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../../slice-types';
import { gridWithDock } from '../gridWithDock';
import { panelsOf } from '../panelsOf';
import { slotWithGrid } from '../slotWithGrid';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../state';
import { parseStoredDockGrid, storedDockGridOf } from './storedDockGrid';
import { layoutOntoGrid } from './layoutOntoGrid';
import { NOTHING_CHANGED } from '../../notifications/errorRecovery';
import { unreadableDockGrids } from './unreadableDockGrids';

type ApplyParams = SliceDeps & {
  readonly sessionId: SessionId;
  readonly raw: string | null;
  readonly claim: LatestClaim;
  readonly before: DrawerGrid;
};

export const appliedDockGrid = ({
  set,
  get,
  sessionId,
  raw,
  claim,
  before,
}: ApplyParams): string | null => {
  const record = raw === null ? null : parseStoredDockGrid({ raw });
  const state = get();
  if (raw !== null && record === null && claim.isCurrent()) {
    if (unreadableDockGrids.takeNotice({ sessionId })) {
      void state.reportError({
        recovery: NOTHING_CHANGED,
        title: "Couldn't read the saved panels of this session",
        error: new Error('The saved layout is in a shape this version does not read.'),
        severity: 'warning',
        sessionId,
        stays: 'The default layout is shown.',
        coalesceKey: `dock-grid-unreadable:${sessionId}`,
      });
    }
    return null;
  }
  if (record === null || !claim.isCurrent() || (state.drawerGrid ?? EMPTY_DRAWER_GRID) !== before) {
    return null;
  }
  const drawer = state.drawer ?? null;
  const back = state.drawerBack ?? null;
  const { dock } = panelsOf({ top: drawer, back, grid: before });
  const slot = slotWithGrid({
    drawer,
    back,
    grid: layoutOntoGrid({ live: gridWithDock({ grid: before, dock }), saved: record }),
    knownSessionIds: new Set(state.sessions.map((session) => session.id)),
  });
  set(slot);
  return storedDockGridOf({ grid: get().drawerGrid ?? EMPTY_DRAWER_GRID });
};
