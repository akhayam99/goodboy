import { DOCK_BOTTOM_CAP, type PaneNode, type PaneSide } from '@goodboy/ui';
import { PANE_ROOT_ID, type DockPanelPlace } from '@goodboy/ui/pane-grid';
import { placedGridOf } from '../../../store/slices/drawer/dockStage/placedGridOf';
import { stagedKeysShownOf } from '../../../shared/navigation/stagedKeysShownOf';
import { stageGuestKeyOf } from '../../../store/slices/shellStage/stageGuestKeyOf';
import { stageToolTreeOf } from '../../../store/slices/shellStage/stageToolTreeOf';
import { treesAreEqual } from '../../../store/slices/shellStage/treesAreEqual';
import type { AppState } from '../../../store/types';

type Params = {
  readonly state: Pick<AppState, 'drawerGrid' | 'currentSessionId' | 'appStudio'>;
  readonly tree: PaneNode | null;
  readonly key: string;
};

type SideParams = {
  readonly side: PaneSide;
};

const NO_HINTS = { isTerminalOpen: false, isSidebarShown: false };

export const toolPlacesOf = ({ state, tree, key }: Params): ReadonlyArray<DockPanelPlace> => {
  const { bottom } = placedGridOf({ state });
  const keys = bottom?.keys ?? [];
  const isStaged = stagedKeysShownOf({ state }).includes(key);
  const isUnder = keys.includes(key);
  const isAt = ({ side }: SideParams): boolean =>
    isStaged &&
    treesAreEqual({
      first: tree,
      second: stageToolTreeOf({
        tree,
        key,
        anchorId: PANE_ROOT_ID,
        side,
        room: undefined,
        hints: NO_HINTS,
      }).tree,
    });
  const edgeOf = ({ side }: SideParams): DockPanelPlace => ({
    side,
    isCurrent: isAt({ side }),
    target: { at: 'stage', anchorId: PANE_ROOT_ID, side },
  });
  const hasEdges = state.currentSessionId !== null && stageGuestKeyOf({ key });
  return [
    ...(hasEdges ? [edgeOf({ side: 'left' })] : []),
    { side: 'right', isCurrent: !isStaged && !isUnder, target: { at: 'page' } },
    ...(hasEdges ? [edgeOf({ side: 'top' })] : []),
    ...(isUnder || keys.length < DOCK_BOTTOM_CAP
      ? [
          {
            side: 'bottom',
            isCurrent: isUnder,
            target: { at: 'bottom', index: keys.length },
          } as const,
        ]
      : []),
  ];
};
