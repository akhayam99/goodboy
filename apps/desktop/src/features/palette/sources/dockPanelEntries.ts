import type { WorkspaceId } from '@goodboy/types';
import { dockFitProbe, type PaneSide } from '@goodboy/ui';
import { LayoutGrid, PanelBottom, PanelLeft, PanelRight, type IconGlyph } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { dockMovesOf, type DockMove } from '../../../store/slices/drawer/dockMovesOf';
import {
  WORKSPACE_TOOL_KINDS,
  type DrawerGrid,
  type WorkspaceToolKind,
} from '../../../store/slices/drawer/state';
import { NAMES } from '../../../shared/utils/names';
import { moveDockOrStage } from '../../session/toolPlaces/moveDockOrStage';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { toolPlacesOf } from '../../session/toolPlaces/toolPlacesOf';
import { ASSISTANT_NAME } from '../../voice/ASSISTANT_NAME';
import type { PaletteEntry, PaletteStep } from '../types';
import { terminalPanelEntries } from './terminalPanelEntries';

type Params = {
  readonly grid: DrawerGrid;
  readonly workspaceId: WorkspaceId | null;
};

type KindParams = {
  readonly kind: string;
};

type ToolParams = {
  readonly kind: WorkspaceToolKind;
};

type LabelParams = {
  readonly name: string;
  readonly target: DockMove['target'];
};

type StepParams = ToolParams & {
  readonly workspaceId: WorkspaceId | null;
};

const PANEL_NAMES: Readonly<Record<WorkspaceToolKind, string>> = {
  terminal: NAMES.terminal,
  browser: NAMES.browser,
  monitoring: NAMES.monitoring,
  ask: 'Ask',
  assistant: ASSISTANT_NAME,
  'pull-request': 'Pull request',
};

const PLACE_ICONS: Readonly<Record<PaneSide, IconGlyph>> = {
  left: PanelLeft,
  right: PanelRight,
  top: PanelBottom,
  bottom: PanelBottom,
};

const toolOf = ({ kind }: KindParams): WorkspaceToolKind | null =>
  WORKSPACE_TOOL_KINDS.find((known) => known === kind) ?? null;

const panelNameOf = ({ kind }: KindParams): string => {
  const tool = toolOf({ kind });
  return tool === null ? kind : PANEL_NAMES[tool];
};

const moveLabelOf = ({ name, target }: LabelParams): string => {
  if (target.at === 'page') {
    return `Move ${name} panel beside the page`;
  }
  const other = panelNameOf({ kind: target.key });
  if (target.at === 'swap') {
    return `Swap ${name} and ${other} panels`;
  }
  if (target.at === 'tab') {
    return `Merge ${name} panel into ${other}`;
  }
  if (target.at === 'beside') {
    return `Move ${name} panel ${target.side === 'before' ? 'left' : 'right'} of ${other}`;
  }
  return `Move ${name} panel ${target.at} ${other}`;
};

const fittingMovesOf = ({ kind }: ToolParams) =>
  dockMovesOf({ grid: useAppStore.getState().drawerGrid, kind, fits: dockFitProbe.fits }).filter(
    (move) => move.isFitting,
  );

const restoreStepOf = ({ kind }: ToolParams): PaletteStep => ({
  title: `Move ${PANEL_NAMES[kind]} panel`,
  placeholder: 'Pick a place',
  entries: [
    {
      key: 'dock-move:restore',
      label: 'Restore to move this panel',
      kind: 'action',
      group: 'action',
      icon: LayoutGrid,
      run: () => useAppStore.getState().restoreDock(),
    },
  ],
});

const moveStepOf = ({ kind, workspaceId }: StepParams): PaletteStep | null => {
  const name = PANEL_NAMES[kind];
  if ((useAppStore.getState().maximizedDock ?? null) !== null) {
    return restoreStepOf({ kind });
  }
  const moves = fittingMovesOf({ kind });
  if (moves.length === 0) {
    return null;
  }
  return {
    title: `Move ${name} panel`,
    placeholder: 'Pick a place',
    entries: moves.map(({ target }) => ({
      key: `dock-move:${kind}:${JSON.stringify(target)}`,
      label: moveLabelOf({ name, target }),
      kind: 'action',
      group: 'action',
      icon: LayoutGrid,
      run: () => {
        const key = JSON.stringify(target);
        if (!fittingMovesOf({ kind }).some((move) => JSON.stringify(move.target) === key)) {
          return;
        }
        void useAppStore.getState().moveDockPanel({ workspaceId, kind, target });
      },
    })),
  };
};

export const dockPanelEntries = ({ grid, workspaceId }: Params): ReadonlyArray<PaletteEntry> => {
  const kinds = grid.columns
    .flat()
    .flatMap((panel) => toolOf({ kind: panel.kind }) ?? [])
    .filter((kind) => fittingMovesOf({ kind }).length > 0);
  const moves: ReadonlyArray<PaletteEntry> = kinds.map((kind) => ({
    key: `dock-move:${kind}`,
    label: `Move ${PANEL_NAMES[kind]} panel…`,
    kind: 'page',
    group: 'action',
    icon: LayoutGrid,
    step: () => moveStepOf({ kind, workspaceId }),
    run: () => undefined,
  }));
  const places: ReadonlyArray<PaletteEntry> = grid.columns.flat().flatMap((panel) => {
    const kind = toolOf({ kind: panel.kind });
    if (kind === null) {
      return [];
    }
    const state = useAppStore.getState();
    return toolPlacesOf({ state, tree: selectStageViewTree({ state }), key: kind })
      .filter((place) => !place.isCurrent)
      .map(({ side, target }): PaletteEntry => ({
        key: `dock-place:${kind}:${side}`,
        label: `Move ${PANEL_NAMES[kind]} to the ${side}`,
        kind: 'page',
        group: 'action',
        icon: PLACE_ICONS[side],
        run: () => void moveDockOrStage({ key: kind, unit: 'panel', target }),
      }));
  });
  return [...places, ...moves, ...terminalPanelEntries({ grid })];
};
