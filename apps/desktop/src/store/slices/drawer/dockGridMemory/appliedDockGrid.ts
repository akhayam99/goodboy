import type { WorkspaceId } from '@goodboy/types';
import type { LatestClaim } from '../../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../../slice-types';
import { slotWithGrid } from '../slotWithGrid';
import { EMPTY_DRAWER_GRID, type DrawerFocus, type DrawerGrid } from '../state';
import { parseStoredDockGrid, storedDockGridOf } from './storedDockGrid';
import { NOTHING_CHANGED } from '../../notifications/errorRecovery';
import { unreadableDockGrids } from './unreadableDockGrids';
import { isRetiredStoredDockGrid } from './isRetiredStoredDockGrid';
import type { RecalledDockGrid } from './recalledDockGrid';
import type { StoredWindowDock } from './readWindowDock';

type ApplyParams = SliceDeps & {
  readonly workspaceId: WorkspaceId;
  readonly stored: StoredWindowDock | null;
  readonly claim: LatestClaim;
  readonly before: DrawerGrid;
};

type FocusParams = {
  readonly focus: DrawerFocus;
  readonly saved: DrawerGrid;
};

const focusKept = ({ focus, saved }: FocusParams): DrawerFocus => {
  if (focus.at !== 'tool') {
    return focus;
  }
  const kind = focus.kind;
  return saved.columns.flat().some((panel) => panel.kind === kind) ? focus : { at: 'page' };
};

export const appliedDockGrid = ({
  set,
  get,
  workspaceId,
  stored,
  claim,
  before,
}: ApplyParams): RecalledDockGrid => {
  const state = get();
  if (stored === null || !claim.isCurrent() || (state.drawerGrid ?? EMPTY_DRAWER_GRID) !== before) {
    return { kind: 'none' };
  }
  const record = parseStoredDockGrid({ raw: stored.raw });
  if (record === null) {
    if (
      !isRetiredStoredDockGrid({ raw: stored.raw }) &&
      unreadableDockGrids.takeNotice({ workspaceId })
    ) {
      void state.reportError({
        recovery: NOTHING_CHANGED,
        title: "Couldn't read the saved panels of this window",
        error: new Error('The saved layout is in a shape this version does not read.'),
        severity: 'warning',
        workspaceId,
        stays: 'The default layout is shown.',
        coalesceKey: `dock-grid-unreadable:${workspaceId}`,
      });
    }
    return { kind: 'none' };
  }
  const grid: DrawerGrid = { ...record, focus: focusKept({ focus: before.focus, saved: record }) };
  set(
    slotWithGrid({
      drawer: state.drawer ?? null,
      back: state.drawerBack ?? null,
      grid,
      knownSessionIds: new Set(state.sessions.map((session) => session.id)),
    }),
  );
  const shown = storedDockGridOf({ grid: get().drawerGrid ?? EMPTY_DRAWER_GRID });
  return { kind: stored.isImported ? 'imported' : 'shown', stored: shown };
};
