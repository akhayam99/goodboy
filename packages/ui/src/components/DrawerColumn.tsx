import { DrawerContentContext } from '../drawerContentContext';
import { DockPanelHostContext } from '../dockPanelHostContext';
import { yieldedGridOf } from '../yieldedGridOf';
import { DockIntakeHost } from './DockIntakeHost';
import { useDrawerColumnWidth } from '../useDrawerColumnWidth';
import { useMemo, useRef } from 'react';
import { solveDock } from '../dockLayout';
import { useDockFrame } from '../useDockFrame';
import { pageFocusPropsOf } from '../pageFocusPropsOf';
import { DrawerDockNode } from './DrawerDockNode';
import { useAsideRef } from '../useAsideRef';
import { cn } from '../cn';
import { DrawerEdgeContext } from '../drawerEdgeContext';
import { DRAWER_PANEL_VARS, type PanelVars } from '../drawerPanelVars';
import { SHEET_CLASSES, type SheetEdge } from '../sheet';
import { DrawerSpacer } from './DrawerSpacer';
import type { DrawerColumnProps } from './drawerColumnProps';
import { SplitHandle } from './SplitHandle';
import { DrawerDetailGroup } from './DrawerDetailGroup';
import { DrawerDockBox } from './DrawerDockBox';
import { DrawerColumnFoot } from './DrawerColumnFoot';
import { useDockMoves } from '../useDockMoves';
import { useDrawerPanel } from '../useDrawerPanel';
import { useDrawerPreview } from '../useDrawerPreview';
import { useEdgeHost } from '../useEdgeHost';
import { useSnapAfterFloat } from '../useSnapAfterFloat';
import { panelAsideWidthOf, type DrawerMode } from '../drawerGeometry';

export const DrawerColumn = ({
  main,
  drawer,
  drawerKey = 'drawer',
  dockGrid: baseGrid = null,
  detail,
  detailKey = 'detail',
  detailKind = null,
  detailSizing = 'side',
  isDetailParked = false,
  detailResizeLabel = 'Resize detail panel',
  ariaLabel,
  resizeLabel,
  drawerRef,
  sizing = 'side',
  placement: basePlacement = 'auto',
  frame = 'none',
  sheetEdge = 'wrapped',
  isParked = false,
  className,
}: DrawerColumnProps) => {
  const {
    spec: dockGrid,
    isYielded,
    isMaximized,
    parked,
    parkedBottom,
    coveringBottom,
  } = yieldedGridOf({ spec: baseGrid });
  const isCovered = isYielded || coveringBottom !== null;
  const placement = isYielded ? 'overlay' : basePlacement;
  const host = useMemo(
    () => ({
      bottomKeys: baseGrid?.bottom?.cells.map((cell) => cell.key) ?? [],
      isYielded: isYielded || isMaximized,
      isMaximized,
      onMove: baseGrid?.onMove,
      onMaximize: baseGrid?.onMaximize,
      onRestore: baseGrid?.onRestore,
    }),
    [baseGrid, isYielded, isMaximized],
  );
  const column = useDrawerColumnWidth();
  const edge = useEdgeHost();
  const { asideRef, setAside } = useAsideRef({ drawerRef });
  const trackRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<HTMLDivElement | null>(null);
  const isDetailOpen = detail != null;
  const preview = useDrawerPreview({ asideRef, trackRef, groupRef });
  const railWidth = edge.width;
  const dock = useDockFrame({
    dockGrid,
    hasDrawer: drawer != null,
    isDetailOpen,
    isDetailParked,
    columnWidth: column.width,
    columnHeight: null,
    railWidth,
    placement,
    sizing,
    detailSizing,
    detailKind,
    previewDock: preview.previewDock,
    previewDetail: preview.previewDetail,
    solve: solveDock,
    resizeLabel,
  });
  const { isOpen, detailWidths, layout } = dock;
  const moves = useDockMoves({
    rootRef: column.ref,
    gridRef: dock.grid.gridRef,
    spec: dockGrid,
    boxes: dock.grid.frame.columns,
    canDrop: dock.grid.canDrop,
    boxesOf: dock.grid.boxesOf,
  });
  const hostedMain = <DockIntakeHost source={moves.intake}>{main}</DockIntakeHost>;
  const mode: DrawerMode = isOpen || isDetailOpen ? layout.mode : 'closed';
  const isOverlay = mode === 'overlay';
  const isDetailOver = layout.isDetailOver && !isOverlay;
  const dockPanel = useDrawerPanel({ isOpen, layoutMode: layout.mode, isParked });
  const detailPanel = useDrawerPanel({
    isOpen: isDetailOpen,
    layoutMode: isDetailOver ? 'overlay' : layout.mode,
    isParked: isDetailParked,
  });
  const isDockShown = isOpen && !isParked;
  const isDetailShown = isDetailOpen && !isDetailParked;
  const isDetailOverPage = isDetailOver || (detailPanel.isOverlayExit && !isOverlay);
  const isOverlayExit = dockPanel.isOverlayExit || (detailPanel.isOverlayExit && isOverlay);
  const isAnyExiting = dockPanel.exit.isExiting || detailPanel.exit.isExiting;
  const isFloating = (isOverlay && (isDockShown || isDetailShown)) || isOverlayExit;
  const isDetailFloating = isFloating || isDetailOverPage;
  useSnapAfterFloat({ ref: asideRef, isFloating });
  const hasRail = railWidth > 0;
  const dockPx = isDockShown || (dockPanel.isOverlayExit && !isParked) ? layout.dock.width : 0;
  const detailPx =
    isDetailShown || (detailPanel.isOverlayExit && !isDetailParked) ? layout.detail.width : 0;
  const pushedDetailPx = isDetailOverPage ? 0 : detailPx;
  preview.live.current = {
    mode,
    rail: railWidth,
    dock: dockPx,
    detail: pushedDetailPx,
    isDetailOver: isDetailOverPage,
  };
  const asideWidth = panelAsideWidthOf({
    dockWidth: dockPx,
    detailWidth: pushedDetailPx,
    railWidth,
  });
  const asideStyle: PanelVars = {
    width: asideWidth,
    [DRAWER_PANEL_VARS.dock]: `${layout.dock.width}px`,
    [DRAWER_PANEL_VARS.detail]: `${layout.detail.width}px`,
  };

  const isPushed = mode === 'push' && (isDockShown || isDetailShown);
  const isSheet = frame === 'sheet';
  const isBesideRail = hasRail || isPushed;
  const sheetState: SheetEdge = isBesideRail ? 'pushed' : sheetEdge;
  const isContainerIdle = detail !== undefined && !isOpen && !dockPanel.exit.isExiting && !hasRail;
  const asideFrameClass = isFloating
    ? cn('pointer-events-none absolute bottom-0 right-0 z-20', isSheet ? 'top-px' : 'top-0')
    : cn(
        'relative col-start-2 row-span-2 row-start-1 motion-safe:transition-[width]',
        isDetailOverPage ? 'overflow-visible' : 'overflow-clip',
      );

  return (
    <DockPanelHostContext.Provider value={host}>
      <DrawerContentContext.Provider
        value={{ columnWidth: column.width, savedWidth: dock.savedWidth, mode }}
      >
        <div
          ref={column.ref}
          data-dock-scene=""
          tabIndex={-1}
          onKeyDownCapture={(event) => moves.drag.onKeyDown({ event })}
          className={cn(
            'relative grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_auto] overflow-hidden focus-visible:outline-none',
            isSheet && isBesideRail && 'pb-default',
            className,
          )}
        >
          <div
            data-container="page"
            data-drawer-main=""
            {...pageFocusPropsOf({ dockGrid })}
            {...(isSheet && { 'data-sheet': sheetState })}
            className={cn(
              'col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col focus-visible:outline-none',
              isCovered && 'invisible',
              isSheet && 'overflow-hidden bg-background',
              isSheet && SHEET_CLASSES[sheetState],
            )}
          >
            <DrawerEdgeContext.Provider value={edge.host}>{hostedMain}</DrawerEdgeContext.Provider>
          </div>
          {isFloating ? (
            <DrawerSpacer railWidth={railWidth} className="col-start-2 row-span-2 row-start-1" />
          ) : null}
          <aside
            ref={setAside}
            aria-label={ariaLabel}
            data-drawer-mode={isDockShown || isDetailShown ? mode : 'closed'}
            data-detail-over={isDetailOver && isDetailShown ? '' : undefined}
            data-drawer-parked={isParked || (isDetailParked && isDetailOpen) ? '' : undefined}
            data-drawer-exit={isAnyExiting ? '' : undefined}
            data-drawer-sizing={sizing}
            data-detail-open={isDetailShown ? '' : undefined}
            style={asideStyle}
            className={cn(
              'flex min-h-0 shrink-0 justify-end',
              asideFrameClass,
              coveringBottom !== null && 'invisible',
              'duration-base ease-enter',
            )}
          >
            <div
              className={cn(
                'flex min-h-0 min-w-0 flex-1',
                !isFloating && !isSheet && 'py-default',
                isDetailOverPage && 'relative',
              )}
              ref={trackRef}
              style={{ minWidth: isFloating ? asideWidth : 0 }}
            >
              {detail !== undefined ? (
                <DrawerDetailGroup
                  groupRef={groupRef}
                  panel={detailPanel}
                  node={detail}
                  panelKey={detailKey}
                  shownWidth={detailPx}
                  width={layout.detail.width}
                  dragMax={layout.detail.dragMax}
                  handleProps={detailWidths.handleProps}
                  resizeLabel={detailResizeLabel}
                  isOpen={isDetailOpen}
                  isParked={isDetailParked}
                  isOverlay={isOverlay || isDetailOverPage}
                  isFloating={isDetailFloating}
                  isOverPage={isDetailOverPage}
                  isInset={!isSheet}
                  mode={isDetailOverPage ? 'overlay' : mode}
                  columnWidth={column.width}
                  savedWidth={detailWidths.width}
                  {...dock.detailFocus}
                />
              ) : null}
              <div
                className={cn(
                  'flex w-3 shrink-0 justify-center',
                  isOverlay && 'pointer-events-auto',
                  isContainerIdle && 'hidden',
                )}
              >
                {isDockShown && dock.dockHandle !== null ? (
                  <SplitHandle {...dock.dockHandle} />
                ) : null}
              </div>
              <DrawerDockBox
                panel={dockPanel}
                node={
                  <DrawerDockNode
                    dockGrid={dockGrid}
                    frame={dock}
                    drawer={drawer}
                    isFloating={isFloating}
                    moves={moves}
                    parked={parked}
                  />
                }
                panelKey={dockGrid === null ? drawerKey : dock.gridKey}
                isOpen={isOpen}
                isParked={isParked}
                isOverlay={isOverlay}
                isFloating={isFloating}
                isIdle={isContainerIdle}
                parkedWidth={layout.dock.width}
                setEdgeHost={edge.setHost}
                isGrid={dock.grid.isGrid}
                isFocused={dock.isSingleFocused}
              />
            </div>
          </aside>
          <DrawerColumnFoot
            dockGrid={dockGrid}
            drawer={drawer}
            moves={moves}
            rootRef={column.ref}
            parkedBottom={parkedBottom}
            coveringBottom={coveringBottom}
          />
        </div>
      </DrawerContentContext.Provider>
    </DockPanelHostContext.Provider>
  );
};
