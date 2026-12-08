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
import { isRetiredStoredDockGrid } from './isRetiredStoredDockGrid';
import type { RecalledDockGrid } from './recalledDockGrid';

type ApplyParams = SliceDeps & {
  readonly sessionId: SessionId;
  readonly row: { readonly grid: string; readonly savedAt: number } | null;
  readonly claim: LatestClaim;
  readonly before: DrawerGrid;
};

export const appliedDockGrid = ({
  set,
  get,
  sessionId,
  row,
  claim,
  before,
}: ApplyParams): RecalledDockGrid => {
  const record = row === null ? null : parseStoredDockGrid({ raw: row.grid });
  const state = get();
  if (row !== null && record === null && claim.isCurrent()) {
    if (
      !isRetiredStoredDockGrid({ raw: row.grid }) &&
      unreadableDockGrids.takeNotice({ sessionId })
    ) {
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
    return { kind: 'none' };
  }
  if (
    row === null ||
    record === null ||
    !claim.isCurrent() ||
    (state.drawerGrid ?? EMPTY_DRAWER_GRID) !== before
  ) {
    return { kind: 'none' };
  }
  if (row.savedAt < state.dockPlacedAt) {
    return { kind: 'outdated' };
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
  return {
    kind: 'shown',
    stored: storedDockGridOf({ grid: get().drawerGrid ?? EMPTY_DRAWER_GRID }),
  };
};
