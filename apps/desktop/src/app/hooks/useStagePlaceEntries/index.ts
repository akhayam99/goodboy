import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { MenuEntry, MenuItemEntry, PaneSide } from '@goodboy/ui';
import { PANE_SIDE_WORDS } from '@goodboy/ui/pane-grid';
import { LayoutGrid, Maximize } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { focusStagePlace } from '../../../shared/navigation/focusStagePlace';
import { noteStageOutcome } from '../../../shared/navigation/noteStageOutcome';
import { stageMovesOf } from '../../../shared/navigation/stageMovesOf';
import { useAppStore } from '../../../store';
import type { StagePlaceId } from '../../../store/slices/shellStage/stagePlaceIds';

type Params = {
  readonly placeId: StagePlaceId;
};

type MoveParams = Params & {
  readonly workspaceId: WorkspaceId;
  readonly moves: ReadonlyArray<PaneSide>;
};

const moveTo =
  ({ placeId, workspaceId, moves }: MoveParams): NonNullable<MenuItemEntry['onSelect']> =>
  async (choice) => {
    const side = moves.find((candidate) => candidate === choice);
    if (side === undefined) {
      return;
    }
    const outcome = await useAppStore
      .getState()
      .moveStageCell({ workspaceId, viewId: placeId, side });
    noteStageOutcome({ workspaceId, outcome });
  };

export const useStagePlaceEntries = ({ placeId }: Params): ReadonlyArray<MenuEntry> => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const moves = useAppStore(useShallow((state) => stageMovesOf({ state, id: placeId })));
  return useMemo((): ReadonlyArray<MenuEntry> => {
    if (workspaceId === null) {
      return [];
    }
    const move: ReadonlyArray<MenuEntry> =
      moves.length === 0
        ? []
        : [
            {
              kind: 'item',
              key: 'place.move',
              label: 'Move',
              icon: LayoutGrid,
              choices: moves.map((side) => ({
                id: side,
                label: PANE_SIDE_WORDS[side],
                isCurrent: false,
              })),
              onSelect: moveTo({ placeId, workspaceId, moves }),
            },
          ];
    return [
      ...move,
      {
        kind: 'item',
        key: 'place.maximize',
        label: 'Maximize',
        icon: Maximize,
        hint: shortcutGlyphs('dock.maximize'),
        onSelect: () => {
          focusStagePlace({ placeId });
          useAppStore.getState().setStageMaximized({ workspaceId, viewId: placeId });
        },
      },
    ];
  }, [placeId, workspaceId, moves]);
};
