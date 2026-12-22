import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import { dockWorkspaceOf } from '../../../../store/slices/drawer/dockGridMemory/dockWorkspaceOf';
import {
  DOCK_GRID_MOVE_KEY,
  DOCK_GRID_RECALL_KEY,
  dockGridMoves,
  dockGridOwner,
  dockGridRecalls,
} from '../../../../store/slices/drawer/dockGridWrites';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../../../../store/slices/drawer/state';
import { storedDockGridOf } from '../../../../store/slices/drawer/dockGridMemory/storedDockGrid';

export const DOCK_GRID_SAVE_DELAY_MS = 300;

type WatchedStore = {
  readonly getState: () => AppStore;
  readonly subscribe: (listener: (state: AppStore) => void) => () => void;
};

type WorkspaceParams = {
  readonly workspaceId: WorkspaceId;
};

type Params = {
  readonly store: WatchedStore;
  readonly delayMs?: number;
};

type PendingSave = {
  readonly workspaceId: WorkspaceId;
  readonly grid: DrawerGrid;
};

export const watchWindowDockGrid = ({
  store,
  delayMs = DOCK_GRID_SAVE_DELAY_MS,
}: Params): (() => void) => {
  const known = new Map<WorkspaceId, string>();
  let pending: PendingSave | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let owner = dockWorkspaceOf({ state: store.getState() });
  let grid = store.getState().drawerGrid ?? EMPTY_DRAWER_GRID;
  dockGridOwner.take({ workspaceId: owner });

  const flush = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    const job = pending;
    pending = null;
    if (job === null) {
      return;
    }
    const stored = storedDockGridOf({ grid: job.grid });
    if (known.get(job.workspaceId) === stored) {
      return;
    }
    void store
      .getState()
      .rememberDockGrid({ workspaceId: job.workspaceId, stored })
      .then((isSaved) => {
        if (isSaved) {
          known.set(job.workspaceId, stored);
        }
      });
  };

  const schedule = ({ workspaceId }: WorkspaceParams): void => {
    pending = { workspaceId, grid };
    if (timer !== null) {
      clearTimeout(timer);
    }
    timer = setTimeout(flush, delayMs);
  };

  const recall = ({ workspaceId }: WorkspaceParams): void => {
    queueMicrotask(() => {
      if (dockWorkspaceOf({ state: store.getState() }) !== workspaceId) {
        return;
      }
      void store
        .getState()
        .recallDockGrid({ workspaceId })
        .then((recalled) => {
          if (recalled.kind === 'shown') {
            known.set(workspaceId, recalled.stored);
            return;
          }
          if (recalled.kind === 'imported' && owner === workspaceId) {
            schedule({ workspaceId });
          }
        });
    });
  };

  if (owner !== null) {
    recall({ workspaceId: owner });
  }

  const unsubscribe = store.subscribe((state) => {
    const nextGrid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
    const nextOwner = dockWorkspaceOf({ state });
    if (nextOwner !== owner) {
      dockGridMoves.cancel({ key: DOCK_GRID_MOVE_KEY });
      flush();
      owner = nextOwner;
      dockGridOwner.take({ workspaceId: owner });
      grid = nextGrid;
      if (owner === null) {
        dockGridRecalls.cancel({ key: DOCK_GRID_RECALL_KEY });
        return;
      }
      recall({ workspaceId: owner });
      return;
    }
    if (nextGrid === grid) {
      return;
    }
    grid = nextGrid;
    if (owner === null) {
      return;
    }
    schedule({ workspaceId: owner });
  });

  const rereadOnFocus = (): void => {
    if (owner === null) {
      return;
    }
    flush();
    recall({ workspaceId: owner });
  };
  window.addEventListener('focus', rereadOnFocus);

  return () => {
    window.removeEventListener('focus', rereadOnFocus);
    unsubscribe();
    flush();
    dockGridOwner.take({ workspaceId: null });
  };
};
