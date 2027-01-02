import type { WorkspaceId } from '@goodboy/types';
import type { PaneNode } from '@goodboy/ui';
import type { SerialQueue } from '../../runtime/state-writes/serialQueue';
import type { SliceDeps } from '../../slice-types';
import { committedDockGrid } from '../drawer/dockGridMemory/committedDockGrid';
import { gridWithTreeGuests } from '../drawer/dockStage/gridWithTreeGuests';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../drawer/state';
import { NOTHING_CHANGED } from '../notifications/errorRecovery';
import { changeShellStage, type StageChange, type StageSettled } from './changeShellStage';
import { stageOutcomeOf } from './stageOutcomeOf';
import type { StageRefusal } from './stageRefusal';
import { STAGE_KEPT_CHANGING, STAGE_UNDO_CONFLICT } from './stageRefusals';
import { storeShellStage } from './storeShellStage';
import { treesAreEqual } from './treesAreEqual';
import type { StageOutcome } from './types';
import { isSameDockLayout } from '../drawer/isSameDockLayout';

type Deps = SliceDeps & {
  readonly queue: SerialQueue;
};

type GridAfterParams = {
  readonly grid: DrawerGrid;
};

export type StageToolMoveParams = {
  readonly workspaceId: WorkspaceId;
  readonly change: StageChange;
  readonly refusal: StageRefusal;
  readonly gridAfter: (params: GridAfterParams) => DrawerGrid | null;
  readonly headline: string;
  readonly message: string;
  readonly stageFailureTitle: string;
  readonly gridFailureTitle: string;
  readonly notOpenSentence: string;
};

type TreeParams = {
  readonly workspaceId: WorkspaceId;
  readonly change: StageChange;
};

type RestoreParams = {
  readonly workspaceId: WorkspaceId;
  readonly from: PaneNode | null;
  readonly to: PaneNode | null;
};

export const createStageToolMove = ({ set, get, queue }: Deps) => {
  const writeTree = ({ workspaceId, change }: TreeParams): Promise<StageSettled | null> =>
    queue.run({
      key: workspaceId,
      task: async () => {
        const settled = await changeShellStage({ workspaceId, change });
        if (settled !== null && settled.isChanged) {
          storeShellStage({ set, workspaceId, tree: settled.tree });
        }
        return settled;
      },
    });

  const restoreTree = async ({
    workspaceId,
    from,
    to,
  }: RestoreParams): Promise<StageSettled | null> => {
    try {
      return await writeTree({
        workspaceId,
        change: ({ tree: current }) =>
          treesAreEqual({ first: current, second: from }) ? to : undefined,
      });
    } catch (error) {
      await get().reportError({
        recovery: NOTHING_CHANGED,
        title: "Couldn't put the panes back",
        error,
        workspaceId,
      });
      return null;
    }
  };

  const run = async ({ ...move }: StageToolMoveParams): Promise<StageOutcome> => {
    const { workspaceId, change, refusal } = move;
    const gridBefore = get().drawerGrid ?? EMPTY_DRAWER_GRID;
    const gridMoved = move.gridAfter({ grid: gridBefore });
    if (gridMoved === null) {
      return { isDone: false, sentence: move.notOpenSentence };
    }
    let settled: StageSettled | null = null;
    try {
      settled = await writeTree({ workspaceId, change });
      if (settled === null) {
        throw new Error(STAGE_KEPT_CHANGING);
      }
    } catch (error) {
      await get().reportError({
        recovery: NOTHING_CHANGED,
        title: move.stageFailureTitle,
        error,
        workspaceId,
        retry: async () => (await run(move)).isDone,
        retryLabel: 'Try again',
      });
      return { isDone: false, sentence: null };
    }
    if (!settled.isChanged) {
      return stageOutcomeOf({ settled, refusal });
    }
    const { before, tree: after } = settled;
    const gridNext = gridWithTreeGuests({ grid: gridMoved, tree: after });
    const isGridWritten = await committedDockGrid({
      set,
      get,
      workspaceId,
      before: gridBefore,
      next: gridNext,
      failureTitle: move.gridFailureTitle,
    });
    if (!isGridWritten) {
      await restoreTree({ workspaceId, from: after, to: before });
      return { isDone: false, sentence: null };
    }
    get().undoable({
      isSilent: true,
      title: move.headline,
      message: move.message,
      conflictMessage: STAGE_UNDO_CONFLICT,
      isCurrent: () =>
        isSameDockLayout({ first: get().drawerGrid ?? EMPTY_DRAWER_GRID, second: gridNext }),
      undo: async () => {
        const back = await restoreTree({ workspaceId, from: after, to: before });
        if (back === null || !back.isChanged) {
          return false;
        }
        const isGridBack = await committedDockGrid({
          set,
          get,
          workspaceId,
          before: gridNext,
          next: gridBefore,
          failureTitle: move.gridFailureTitle,
        });
        if (!isGridBack) {
          await restoreTree({ workspaceId, from: before, to: after });
        }
        return isGridBack;
      },
    });
    return { isDone: true, sentence: null };
  };

  return run;
};
