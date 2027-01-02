import type { WorkspaceId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';
import type { SliceDeps } from '../../slice-types';
import { NOTHING_CHANGED } from '../notifications/errorRecovery';
import { gridWithStageTool } from '../drawer/dockStage/gridWithStageTool';
import { gridWithoutStageTool } from '../drawer/dockStage/gridWithoutStageTool';
import { gridAfterDockMove } from '../drawer/gridAfterDockMove';
import { WORKSPACE_TOOL_KINDS } from '../drawer/state';
import { createGuestRelease, type GuestRelease } from './createGuestRelease';
import { dockGridOwner } from '../drawer/dockGridWrites';
import { committedDockGrid } from '../drawer/dockGridMemory/committedDockGrid';
import { EMPTY_DRAWER_GRID } from '../drawer/state';
import { createStageToolMove } from './createStageToolMove';
import { changeShellStage, type StageChange, type StageSettled } from './changeShellStage';
import { readShellStage } from './readShellStage';
import { shellStageInitialState } from './state';
import { STAGE_KEPT_CHANGING, STAGE_TOOL_NOT_OPEN, STAGE_UNDO_CONFLICT } from './stageRefusals';
import { stageChanges } from './stageChanges';
import { stageFitHintsOf } from './stageFitHintsOf';
import type { StageRefusal } from './stageRefusal';
import { goneNoticeOf } from './goneNoticeOf';
import { stageOutcomeOf } from './stageOutcomeOf';
import { stageTreeWithoutClosed } from './stageTreeWithoutClosed';
import { storeShellStage } from './storeShellStage';
import { treesAreEqual } from './treesAreEqual';
import type { ShellStageSlice, StageRetirement } from './types';
import { isSameDockLayout } from '../drawer/isSameDockLayout';
import { stagePlaceIdOf } from './stagePlaceIdOf';

type RunParams = {
  readonly workspaceId: WorkspaceId;
  readonly change: StageChange;
  readonly failureTitle: string;
};

type RetireParams = Omit<RunParams, 'failureTitle'>;

type RunResult = {
  readonly settled: StageSettled | null;
  readonly release: GuestRelease | null;
};

type UndoParams = {
  readonly workspaceId: WorkspaceId;
  readonly message: string;
  readonly headline: string;
  readonly settled: StageSettled | null;
  readonly release: GuestRelease | null;
};

export const createShellStageSlice = ({ set, get }: SliceDeps): ShellStageSlice => {
  const queue = createSerialQueue();
  const latest = createLatestOnly();
  const moveTool = createStageToolMove({ set, get, queue });
  const releaseGuests = createGuestRelease({ set, get });

  const onShown =
    ({ workspaceId, change }: RetireParams): StageChange =>
    ({ tree }) =>
      dockGridOwner.read() === workspaceId
        ? change({
            tree: stageTreeWithoutClosed({
              tree,
              shownKeys: get().drawerGrid?.stage?.keys ?? [],
            }),
          })
        : change({ tree });

  const write = ({ workspaceId, change, failureTitle }: RunParams): Promise<RunResult> =>
    queue.run({
      key: workspaceId,
      task: async () => {
        const attemptOnce = async (): Promise<RunResult> => {
          try {
            const settled = await changeShellStage({ workspaceId, change });
            if (settled === null) {
              throw new Error(STAGE_KEPT_CHANGING);
            }
            if (!settled.isChanged) {
              return { settled, release: null };
            }
            storeShellStage({ set, workspaceId, tree: settled.tree });
            const release = await releaseGuests({ workspaceId, tree: settled.tree });
            return { settled, release };
          } catch (error) {
            await get().reportError({
              recovery: NOTHING_CHANGED,
              title: failureTitle,
              error,
              workspaceId,
              retry: async () =>
                (await write({ workspaceId, change, failureTitle })).settled !== null,
              retryLabel: 'Try again',
            });
            return { settled: null, release: null };
          }
        };
        return attemptOnce();
      },
    });

  const offerUndo = ({ workspaceId, message, headline, settled, release }: UndoParams): void => {
    if (settled === null || !settled.isChanged) {
      return;
    }
    const { before, tree: after } = settled;
    get().undoable({
      isSilent: true,
      title: headline,
      message,
      conflictMessage: STAGE_UNDO_CONFLICT,
      ...(release !== null && {
        isCurrent: () =>
          isSameDockLayout({ first: get().drawerGrid ?? EMPTY_DRAWER_GRID, second: release.next }),
      }),
      undo: async () => {
        const result = await write({
          workspaceId,
          failureTitle: "Couldn't bring the session back",
          change: ({ tree: current }) =>
            treesAreEqual({ first: current, second: after }) ? before : undefined,
        });
        if (result.settled?.isChanged !== true) {
          return false;
        }
        if (release === null) {
          set({ shellStageUndone: { from: after, to: before } });
          return true;
        }
        const isGridBack = await committedDockGrid({
          set,
          get,
          workspaceId: release.workspaceId,
          before: release.next,
          next: release.before,
          failureTitle: "Couldn't put the panels back",
        });
        if (!isGridBack) {
          await write({
            workspaceId,
            failureTitle: "Couldn't bring the session back",
            change: ({ tree: current }) =>
              treesAreEqual({ first: current, second: before }) ? after : undefined,
          });
          return false;
        }
        set({ shellStageUndone: { from: after, to: before } });
        return true;
      },
    });
  };

  const retire = async ({ workspaceId, change }: RetireParams): Promise<StageRetirement | null> => {
    const result = await write({
      workspaceId,
      failureTitle: "Couldn't update the panes",
      change,
    });
    if (result.settled?.isChanged !== true) {
      return null;
    }
    const { before, tree: after } = result.settled;
    return {
      restore: async () => {
        const back = await write({
          workspaceId,
          failureTitle: "Couldn't bring the panes back",
          change: ({ tree: current }) =>
            treesAreEqual({ first: current, second: after }) ? before : undefined,
        });
        return back.settled?.isChanged === true;
      },
    };
  };

  return {
    ...shellStageInitialState,
    loadShellStage: async ({ workspaceId }) => {
      const pruned = { count: 0 };
      await queue.run({
        key: workspaceId,
        task: async () => {
          await latest.run({
            key: workspaceId,
            request: () => readShellStage({ workspaceId }),
            apply: ({ tree, goneCount }) => {
              pruned.count = goneCount;
              storeShellStage({
                set,
                workspaceId,
                tree,
                ...(goneCount > 0 && { notice: goneNoticeOf({ count: goneCount }) }),
              });
            },
          });
        },
      });
      await releaseGuests({ workspaceId, tree: get().shellStage[workspaceId] ?? null });
      if (pruned.count > 0) {
        await write({
          workspaceId,
          failureTitle: "Couldn't update the panes",
          change: ({ tree }) => tree,
        });
      }
    },
    openBesideOnStage: async ({ workspaceId, anchorId, viewId, side, title, room }) => {
      const refusal: StageRefusal = { sentence: null };
      const result = await write({
        workspaceId,
        failureTitle: "Couldn't open the session beside",
        change: onShown({
          workspaceId,
          change: stageChanges.beside({
            anchorId,
            apartId: get().shellStageApart,
            viewId,
            side,
            room,
            hints: stageFitHintsOf({ state: get() }),
            refusal,
          }),
        }),
      });
      if (result.settled?.isChanged === true && title !== '') {
        offerUndo({
          workspaceId,
          headline: 'Opened beside',
          message: title,
          settled: result.settled,
          release: result.release,
        });
      }
      return stageOutcomeOf({ settled: result.settled, refusal });
    },
    placeToolOnStage: async ({ workspaceId, key, soloId, anchorId, side, title, room }) => {
      const refusal: StageRefusal = { sentence: null };
      return moveTool({
        workspaceId,
        change: onShown({
          workspaceId,
          change: stageChanges.toolBeside({
            soloId,
            apartId: get().shellStageApart,
            anchorId,
            key,
            side,
            room,
            hints: stageFitHintsOf({ state: get(), movingKey: key }),
            refusal,
          }),
        }),
        refusal,
        gridAfter: ({ grid }) => gridWithStageTool({ grid, key }),
        headline: 'Moved beside the sessions',
        message: title,
        stageFailureTitle: "Couldn't open the tool beside",
        gridFailureTitle: "Couldn't move the panel",
        notOpenSentence: STAGE_TOOL_NOT_OPEN,
      });
    },
    returnToolFromStage: async ({ workspaceId, key, title, target }) => {
      const refusal: StageRefusal = { sentence: null };
      return moveTool({
        workspaceId,
        change: onShown({ workspaceId, change: stageChanges.toolOut({ key, refusal }) }),
        refusal,
        gridAfter: ({ grid }) => {
          const released = gridWithoutStageTool({ grid, key });
          const kind = WORKSPACE_TOOL_KINDS.find((known) => known === key);
          if (released === null || target === undefined || kind === undefined) {
            return released;
          }
          return gridAfterDockMove({ before: released, kind, target, unit: 'panel' }) ?? released;
        },
        headline: 'Moved back to the dock',
        message: title,
        stageFailureTitle: "Couldn't move the tool back",
        gridFailureTitle: "Couldn't move the panel",
        notOpenSentence: STAGE_TOOL_NOT_OPEN,
      });
    },
    showViewOnStage: async ({ workspaceId, targetId, viewId, title = '' }) => {
      const refusal: StageRefusal = { sentence: null };
      const result = await write({
        workspaceId,
        failureTitle: "Couldn't show it here",
        change: onShown({
          workspaceId,
          change: stageChanges.showHere({ targetId, viewId, refusal }),
        }),
      });
      if (title !== '') {
        offerUndo({
          workspaceId,
          headline: 'Showed here',
          message: title,
          settled: result.settled,
          release: result.release,
        });
      }
      return stageOutcomeOf({ settled: result.settled, refusal });
    },
    swapOnStage: async ({ workspaceId, first, second, title }) => {
      const refusal: StageRefusal = { sentence: null };
      const result = await write({
        workspaceId,
        failureTitle: "Couldn't swap the sessions",
        change: onShown({ workspaceId, change: stageChanges.swap({ first, second, refusal }) }),
      });
      offerUndo({
        workspaceId,
        headline: 'Swapped places',
        message: title,
        settled: result.settled,
        release: result.release,
      });
      return stageOutcomeOf({ settled: result.settled, refusal });
    },
    closeStageCell: async ({ workspaceId, viewId, title }) => {
      const refusal: StageRefusal = { sentence: null };
      const result = await write({
        workspaceId,
        failureTitle: "Couldn't close the pane",
        change: onShown({ workspaceId, change: stageChanges.close({ viewId, refusal }) }),
      });
      if (result.settled?.isChanged === true) {
        set((state) =>
          state.shellStageMaximized[workspaceId] === viewId
            ? { shellStageMaximized: { ...state.shellStageMaximized, [workspaceId]: null } }
            : {},
        );
      }
      offerUndo({
        workspaceId,
        headline: 'Closed the pane',
        message: stagePlaceIdOf({ id: viewId }) === null ? `${title} keeps running` : title,
        settled: result.settled,
        release: result.release,
      });
      return stageOutcomeOf({ settled: result.settled, refusal });
    },
    resizeStage: async ({ workspaceId, path, weights }) => {
      const result = await write({
        workspaceId,
        failureTitle: "Couldn't save the size of the panes",
        change: onShown({ workspaceId, change: stageChanges.resize({ path, weights }) }),
      });
      return stageOutcomeOf({ settled: result.settled, refusal: { sentence: null } });
    },
    moveStageCell: async ({ workspaceId, viewId, side }) => {
      const refusal: StageRefusal = { sentence: null };
      const result = await write({
        workspaceId,
        failureTitle: "Couldn't move the pane",
        change: onShown({ workspaceId, change: stageChanges.move({ viewId, side, refusal }) }),
      });
      offerUndo({
        workspaceId,
        headline: 'Moved the pane',
        message: '',
        settled: result.settled,
        release: result.release,
      });
      return stageOutcomeOf({ settled: result.settled, refusal });
    },
    retireStageTools: ({ workspaceId, keys }) =>
      retire({ workspaceId, change: stageChanges.retire({ keys }) }),
    clearShellStage: async ({ workspaceId }) =>
      get().shellStage[workspaceId] === undefined
        ? null
        : retire({ workspaceId, change: ({ tree }) => (tree === null ? undefined : null) }),
    reconcileShellStage: async ({ workspaceId, liveIds }) => {
      const gone = { count: 0 };
      const live = new Set<string>(liveIds);
      const result = await write({
        workspaceId,
        failureTitle: "Couldn't update the panes",
        change: stageChanges.gone({ liveIds: live, gone }),
      });
      if (result.settled?.isChanged === true) {
        set((state) => ({
          shellStageNotice: {
            ...state.shellStageNotice,
            [workspaceId]: goneNoticeOf({ count: gone.count }),
          },
        }));
      }
    },
    setStageMaximized: ({ workspaceId, viewId }) =>
      set((state) => ({
        shellStageMaximized: { ...state.shellStageMaximized, [workspaceId]: viewId },
      })),
    setStageStudio: ({ placeId, studio }) =>
      set((state) => ({
        shellStageStudios: { ...state.shellStageStudios, [placeId]: studio },
      })),
    focusStagePlace: ({ placeId }) =>
      set((state) => (state.shellStageFocus === placeId ? state : { shellStageFocus: placeId })),
    setStageApart: ({ sessionId }) =>
      set((state) =>
        state.shellStageApart === sessionId ? state : { shellStageApart: sessionId },
      ),
    clearShellStageNotice: ({ workspaceId }) =>
      set((state) => ({ shellStageNotice: { ...state.shellStageNotice, [workspaceId]: null } })),
  };
};
