import { createElement, useMemo, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  dockFoldOrderOf,
  type DockGridCell,
  type DockGridSpec,
  type DrawerPlacement,
  type DrawerSizing,
} from '@goodboy/ui';
import { DRAWER_KINDS } from '../../../store/slices/drawer/drawerKinds';
import { panelFocusKeyOf } from '../../../store/slices/drawer/panelFocusKeyOf';
import { shellPanelsOf } from '../../../store/slices/drawer/shellPanelsOf';
import {
  EMPTY_DRAWER_GRID,
  TERMINAL_PANEL_KEYS,
  type OpenDrawer,
  type TerminalPanelKey,
} from '../../../store/slices/drawer/state';
import { focusShellPanel } from '../../../shared/shellFocus/focusShellPanel';
import { resizeShellColumn } from '../../../shared/shellFocus/resizeShellColumn';
import { splitShellColumn } from '../../../shared/shellFocus/splitShellColumn';
import { closeShellPanel } from '../../../shared/shellFocus/closeShellPanel';
import { STAGE_GUEST_SOURCE } from '../../components/MainRegion/stage/stageGuestSource';
import { moveDockOrStage } from '../../../features/session/toolPlaces/moveDockOrStage';
import { selectStageViewTree } from '../../../shared/navigation/selectStageViewTree';
import { toolPlacesOf } from '../../../features/session/toolPlaces/toolPlacesOf';
import { maximizeShellPanel } from '../../../shared/shellFocus/maximizeShellPanel';
import { restoreShellPanel } from '../../../shared/shellFocus/restoreShellPanel';
import { selectStageMinWidth } from '../../../shared/navigation/selectStageMinWidth';
import { selectIsPageYielded } from '../../../shared/navigation/selectIsPageYielded';
import { useRestoreDockOnChange } from '../useRestoreDockOnChange';
import { resizeShellBottom } from '../../../shared/shellFocus/resizeShellBottom';
import { announceShellFold } from '../../../shared/shellFocus/announceShellFold';
import { monitoringAttentionOf } from '../../../features/monitoring/monitoringAttentionOf';
import { hasTerminalActivityOf } from './hasTerminalActivityOf';
import { dockBusyKindsOf } from './dockBusyKindsOf';
import { dockScopeHintsOf } from './dockScopeHintsOf';
import { dockToolIconOf } from './dockToolIconOf';
import { dockToolLabelOf } from '../../../features/session/toolPlaces/dockToolLabelOf';
import { incomingCellsOf } from './incomingCellsOf';
import { openKeysOf } from './openKeysOf';
import { terminalPanelColumnsOf } from './terminalPanelColumnsOf';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { pullRequestTabOf } from './pullRequestTabOf';
import { pullRequestTabsOf } from './pullRequestTabsOf';
import { placedGridOf } from '../../../store/slices/drawer/dockStage/placedGridOf';
import { isDockHostKind } from '../../../store/slices/navigation/isDockHostKind';
import { selectDrawerPlacement } from '../../../store/slices/drawer/selectDrawerPlacement';
import { useAppStore } from '../../../store';
import { isAskStreaming } from '../../../store/slices/ask/isAskStreaming';
import { detailWidthIdOf } from '../../../store/slices/drawer/detailWidthIdOf';
import { drawerSizingOf } from '../../../store/slices/drawer/drawerSizingOf';
import { isCalendarDrawer } from '../../../store/slices/drawer/calendar/isCalendarDrawer';
import { selectDetailDrawer } from '../../../store/slices/drawer/selectDetailDrawer';
import { selectDockDrawer } from '../../../store/slices/drawer/selectDockDrawer';
import { TerminalNewTab } from '../../../features/terminal/components/TerminalDock/TerminalNewTab';
import { terminalTabNode } from '../../../features/terminal/components/TerminalDock/terminalTabNode';
import { ShellToolRail } from '../../components/ShellToolRail';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';

type Params = Record<never, never>;

type ExtraCellParams = {
  readonly key: TerminalPanelKey;
};

type CellParams = {
  readonly panel: OpenDrawer;
};

type ShellRight = {
  readonly dockGrid: DockGridSpec;
  readonly rightRail: ReactNode;
  readonly isDrawerMounted: boolean;
  readonly isDrawerParked: boolean;
  readonly isDockInStudio: boolean;
  readonly isDetailMounted: boolean;
  readonly isDetailParked: boolean;
  readonly dockSizing: DrawerSizing;
  readonly detailFrame: {
    readonly detailSizing: DrawerSizing;
    readonly detailKind: string | null;
  };
  readonly placement: DrawerPlacement;
  readonly pageMinWidth: number;
};

export const useShellRight = ({}: Params): ShellRight => {
  const isRailInStudio = useAppStore((state) =>
    isDockHostKind({ kind: state.appStudio?.kind ?? null }),
  );
  const isDrawerMounted = useAppStore((state) => selectDockDrawer({ state }) !== null);
  const isDetailMounted = useAppStore((state) => {
    const detail = selectDetailDrawer({ state });
    if (detail === null) {
      return false;
    }
    return !(state.appStudio !== null && isCalendarDrawer({ entry: detail }));
  });
  const isStudioShown = useAppStore((state) => state.appStudio !== null);
  const dockSizing = useAppStore((state) =>
    drawerSizingOf({ drawer: selectDockDrawer({ state }) }),
  );
  const detailSizing = useAppStore((state) =>
    drawerSizingOf({ drawer: selectDetailDrawer({ state }) }),
  );
  const detailKind = useAppStore((state) =>
    detailWidthIdOf({ drawer: selectDetailDrawer({ state }) }),
  );
  const placement = useAppStore(selectDrawerPlacement);
  const pageMinWidth = useAppStore((state) => selectStageMinWidth({ state }));
  const drawer = useAppStore((state) => state.drawer);
  const drawerBack = useAppStore((state) => state.drawerBack);
  const drawerGrid = useAppStore((state) => placedGridOf({ state }));
  const focusedTerminalPanel = useAppStore((state) => state.terminalPanelView?.focused ?? null);
  const stageTree = useAppStore((state) => selectStageViewTree({ state }));
  const isPageYielded = useAppStore((state) => selectIsPageYielded({ state }));
  const maximizedDock = useAppStore((state) => state.maximizedDock ?? null);
  const currentSessionId = useAppStore((state) => state.currentSessionId);
  const appStudio = useAppStore((state) => state.appStudio);
  const scopeHints = useAppStore(
    useShallow((state) =>
      dockScopeHintsOf({
        panels: (state.drawerGrid ?? EMPTY_DRAWER_GRID).columns.flat(),
        currentSessionId: state.currentSessionId,
        sessions: state.sessions,
      }),
    ),
  );
  const pullRequestTabs = useAppStore(
    useShallow((state) =>
      pullRequestTabsOf({
        state,
        panels: (state.drawerGrid ?? EMPTY_DRAWER_GRID).columns.flat(),
      }),
    ),
  );
  const hasTerminalActivity = useAppStore((state) => hasTerminalActivityOf({ state }));
  const hasAttention = useAppStore((state) => monitoringAttentionOf({ state }).length > 0);
  const isAskBusy = useAppStore(
    (state) =>
      state.currentSessionId !== null &&
      isAskStreaming({ state, sessionId: state.currentSessionId }),
  );
  const dockGrid = useMemo<DockGridSpec>(() => {
    const panels = shellPanelsOf({
      state: { drawer, drawerBack, drawerGrid, currentSessionId, appStudio },
    });
    const busy = dockBusyKindsOf({ hasTerminalActivity, hasAttention, isAskStreaming: isAskBusy });
    const cellOf = ({ panel }: CellParams): DockGridCell => {
      const hint = scopeHints[panel.kind];
      const icon =
        panel.kind === 'pull-request' ? CONCEPT_ICONS.pr : dockToolIconOf({ key: panel.kind });
      return {
        key: panel.kind,
        sizing: DRAWER_KINDS[panel.kind].sizing,
        savedWidth: drawerGrid.widths[panel.kind],
        rowMin: DRAWER_KINDS[panel.kind].rowMin,
        hasActivity: busy.includes(panel.kind),
        ...(panel.kind === 'pull-request'
          ? (pullRequestTabs[panel.payload.mountId] ??
            pullRequestTabOf({ host: 'github', pr: null }))
          : { label: dockToolLabelOf({ key: panel.kind }) }),
        ...(icon === undefined ? {} : { icon }),
        ...(hint === undefined ? {} : { hint }),
        ...(panel.kind === 'terminal'
          ? { tabNode: terminalTabNode, tabAdd: createElement(TerminalNewTab) }
          : {}),
      };
    };
    const allPanels = panels.tools.flat();
    const terminalEntry = allPanels.find((panel) => panel.kind === 'terminal');
    const terminalPanels =
      terminalEntry === undefined
        ? []
        : terminalPanelsOf({ grid: drawerGrid ?? EMPTY_DRAWER_GRID });
    const staged = (drawerGrid ?? EMPTY_DRAWER_GRID).stage?.keys ?? [];
    const extraKeys: ReadonlyArray<TerminalPanelKey> = terminalPanels.flatMap((panel) =>
      panel.key === 'terminal' || staged.includes(panel.key) ? [] : panel.key,
    );
    const extraCellOf = ({ key }: ExtraCellParams): DockGridCell =>
      terminalEntry === undefined
        ? { key, sizing: DRAWER_KINDS.terminal.sizing }
        : {
            ...cellOf({ panel: terminalEntry }),
            key,
            savedWidth: drawerGrid.widths[key],
            canGroup: false,
          };
    const focusKey = panelFocusKeyOf({ panels });
    return {
      bottom: {
        cells: panels.bottom.map((panel) => cellOf({ panel })),
        height: (drawerGrid ?? EMPTY_DRAWER_GRID).bottom?.height ?? null,
        onResize: resizeShellBottom,
      },
      columns: terminalPanelColumnsOf({
        panels: terminalPanels,
        hidden: staged,
        cellOf: extraCellOf,
        columns: panels.layout.map((column) =>
          column.map((panel) => {
            const chosen = (drawerGrid ?? EMPTY_DRAWER_GRID).tabs?.[panel.kind];
            if (chosen === undefined) {
              return cellOf({ panel });
            }
            const members = chosen.keys
              .filter((key) => key !== panel.kind)
              .flatMap((key) => allPanels.find((candidate) => candidate.kind === key) ?? [])
              .map((member) => cellOf({ panel: member }));
            return {
              ...cellOf({ panel }),
              tabs: { keys: chosen.keys, active: chosen.active, members },
            };
          }),
        ),
      }),
      incoming: [
        ...incomingCellsOf({
          open: [...allPanels, ...panels.bottom].map((panel) => panel.kind),
          widths: (drawerGrid ?? EMPTY_DRAWER_GRID).widths,
        }),
        ...(terminalEntry === undefined
          ? []
          : TERMINAL_PANEL_KEYS.filter(
              (key) => !terminalPanels.some((panel) => panel.key === key),
            ).map((key) => extraCellOf({ key }))),
      ],
      focus:
        focusKey === 'terminal' &&
        focusedTerminalPanel !== null &&
        extraKeys.includes(focusedTerminalPanel)
          ? focusedTerminalPanel
          : focusKey,
      scope: currentSessionId ?? '',
      maximized: maximizedDock,
      isPageYielded,
      foldOrder: dockFoldOrderOf({
        keys: [...panels.layout.flat().map((panel) => panel.kind), ...extraKeys],
        used: (drawerGrid ?? EMPTY_DRAWER_GRID).used,
        busy,
      }),
      splits: (drawerGrid ?? EMPTY_DRAWER_GRID).splits,
      onFocus: focusShellPanel,
      onClose: closeShellPanel,
      onResize: resizeShellColumn,
      onSplit: splitShellColumn,
      onMove: moveDockOrStage,
      placesOf: ({ key }) =>
        toolPlacesOf({ state: { drawerGrid, currentSessionId, appStudio }, tree: stageTree, key }),
      stage: STAGE_GUEST_SOURCE,
      onMaximize: maximizeShellPanel,
      onRestore: restoreShellPanel,
      onFold: ({ opened, folds }) =>
        announceShellFold({ fold: { opened, folds }, labelOf: dockToolLabelOf }),
    };
  }, [
    drawer,
    drawerBack,
    drawerGrid,
    focusedTerminalPanel,
    currentSessionId,
    appStudio,
    hasTerminalActivity,
    hasAttention,
    isAskBusy,
    maximizedDock,
    isPageYielded,
    stageTree,
    scopeHints,
    pullRequestTabs,
  ]);
  useRestoreDockOnChange({
    maximized: maximizedDock,
    open: [...openKeysOf({ dockGrid }), ...(drawerGrid?.stage?.keys ?? [])],
  });
  return {
    dockGrid,
    placement,
    pageMinWidth,
    rightRail: isRailInStudio ? null : createElement(ShellToolRail),
    isDrawerMounted:
      isDrawerMounted || dockGrid.columns.length > 0 || (dockGrid.bottom?.cells.length ?? 0) > 0,
    isDrawerParked: false,
    isDockInStudio: isRailInStudio,
    isDetailMounted,
    isDetailParked: isDetailMounted && isStudioShown,
    dockSizing,
    detailFrame: { detailSizing, detailKind },
  };
};
