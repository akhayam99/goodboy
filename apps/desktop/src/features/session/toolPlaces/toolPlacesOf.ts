import { DOCK_BOTTOM_CAP, type PaneNode, type PaneSide } from '@goodboy/ui';
import { PANE_ROOT_ID, type DockPanelPlace } from '@goodboy/ui/pane-grid';
import { placedGridOf } from '../../../store/slices/drawer/dockStage/placedGridOf';
import { stagedKeysShownOf } from '../../../shared/navigation/stagedKeysShownOf';
import { stageBaseTreeOf } from '../../../store/slices/shellStage/stageBaseTreeOf';
import { stageGuestKeyOf } from '../../../store/slices/shellStage/stageGuestKeyOf';
import { stageToolTreeOf } from '../../../store/slices/shellStage/stageToolTreeOf';
import { treesAreEqual } from '../../../store/slices/shellStage/treesAreEqual';
import type { StageRoom } from '../../../store/slices/shellStage/types';
import { stageViewKeyOf } from '../../../shared/navigation/stageViewKeyOf';
import type { StageAddress } from '../../../shared/navigation/stageAddress';

type Params = {
  readonly state: StageAddress;
  readonly tree: PaneNode | null;
  readonly key: string;
  readonly room: StageRoom | null;
};

type SideParams = {
  readonly side: PaneSide;
};

const NO_HINTS = { isTerminalOpen: false, isSidebarShown: false };

export const toolPlacesOf = ({ state, tree, key, room }: Params): ReadonlyArray<DockPanelPlace> => {
  const { bottom } = placedGridOf({ state });
  const keys = bottom?.keys ?? [];
  const isStaged = stagedKeysShownOf({ state }).includes(key);
  const isUnder = keys.includes(key);
  const soloId = stageViewKeyOf({ state });
  const base =
    soloId === null
      ? null
      : stageBaseTreeOf({ tree, anchorId: soloId, apartId: state.shellStageApart });
  const treeAt = ({ side }: SideParams): PaneNode | null =>
    stageToolTreeOf({
      tree: base,
      key,
      anchorId: PANE_ROOT_ID,
      side,
      room: room ?? undefined,
      hints: NO_HINTS,
    }).tree;
  const edgesOf = ({ side }: SideParams): ReadonlyArray<DockPanelPlace> => {
    const next = base === null || !stageGuestKeyOf({ key }) ? null : treeAt({ side });
    return next === null
      ? []
      : [
          {
            side,
            isCurrent: isStaged && treesAreEqual({ first: base, second: next }),
            target: { at: 'stage', anchorId: PANE_ROOT_ID, side },
          },
        ];
  };
  return [
    ...edgesOf({ side: 'left' }),
    { side: 'right', isCurrent: !isStaged && !isUnder, target: { at: 'page' } },
    ...edgesOf({ side: 'top' }),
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
