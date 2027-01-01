import { DrawerContentContext } from '../drawerContentContext';
import { DockPanelHostContext } from '../dockPanelHostContext';
import { yieldedGridOf } from '../yieldedGridOf';
import { DockIntakeHost } from './DockIntakeHost';
import { useDrawerColumnWidth } from '../useDrawerColumnWidth';
import { useRef } from 'react';
import { solveDock } from '../dockLayout';
import { useDockFrame } from '../useDockFrame';
import { pageFocusPropsOf } from '../pageFocusPropsOf';
import { DrawerDockNode } from './DrawerDockNode';
import { useAsideRef } from '../useAsideRef';
import { cn } from '../cn';
import { DrawerEdgeContext } from '../drawerEdgeContext';
import { SHEET_CLASSES, type SheetEdge } from '../sheet';
import { DrawerSpacer } from './DrawerSpacer';
import type { DrawerColumnProps } from './drawerColumnProps';
import { SplitHandle } from './SplitHandle';
import { DrawerDetailGroup } from './DrawerDetailGroup';
import { DrawerDockBox } from './DrawerDockBox';
import { DrawerColumnFoot } from './DrawerColumnFoot';
import { useDockMoves } from '../useDockMoves';
import { useDrawerPreview } from '../useDrawerPreview';
import { useDockPanelHost } from '../useDockPanelHost';
import { useDrawerColumnPanels } from '../useDrawerColumnPanels';
import { useIsDockHandedOver } from '../useIsDockHandedOver';
import { DockRebuiltContext } from '../dockRebuiltContext';
import { useEdgeHost } from '../useEdgeHost';
import { drawerAsideClassOf } from '../drawerAsideClassOf';
import { useDockLayoutMotion } from '../layoutMotion/useDockLayoutMotion';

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
  hasRightInset = false,
  isParked = false,
  pageMinWidth = 0,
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
  const host = useDockPanelHost({ baseGrid, isYielded, isMaximized });
  const column = useDrawerColumnWidth();
  const isHandedOver = useIsDockHandedOver({ dockGrid: baseGrid });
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
    pageMinWidth,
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
  const panels = useDrawerColumnPanels({
    layout,
    preview,
    asideRef,
    railWidth,
    isOpen,
    isParked,
    isDetailOpen,
    isDetailParked,
    isHandedOver,
  });
  useDockLayoutMotion({ spec: dockGrid, panels, rootRef: column.ref });
  const hasRail = railWidth > 0;
  const isPushed = panels.mode === 'push' && (panels.isDockShown || panels.isDetailShown);
  const isSheet = frame === 'sheet';
  const isBesideRail = hasRail || isPushed;
  const sheetState: SheetEdge = isBesideRail || (isSheet && hasRightInset) ? 'pushed' : 'wrapped';
  const isContainerIdle =
    detail !== undefined && !isOpen && !panels.dockPanel.exit.isExiting && !hasRail;
  const asideFrameClass = drawerAsideClassOf({
    isFloating: panels.isFloating,
    isSheet,
    isOverflowVisible: panels.isDetailOverPage || moves.drag.liftedKey !== null,
  });

  return (
    <DockPanelHostContext.Provider value={host}>
      <DrawerContentContext.Provider
        value={{ columnWidth: column.width, savedWidth: dock.savedWidth, mode: panels.mode }}
      >
        <div
          ref={column.ref}
          data-dock-scene=""
          tabIndex={-1}
          onKeyDownCapture={(event) => moves.drag.onKeyDown({ event })}
          className={cn(
            'relative grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] grid-rows-[minmax(0,1fr)_auto] overflow-hidden focus-visible:outline-none',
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
          {panels.isFloating ? (
            <DrawerSpacer railWidth={railWidth} className="col-start-2 row-span-2 row-start-1" />
          ) : null}
          <aside
            ref={setAside}
            aria-label={ariaLabel}
            data-drawer-mode={panels.isDockShown || panels.isDetailShown ? panels.mode : 'closed'}
            data-detail-over={panels.isDetailOver && panels.isDetailShown ? '' : undefined}
            data-drawer-parked={isParked || (isDetailParked && isDetailOpen) ? '' : undefined}
            data-drawer-exit={panels.isAnyExiting ? '' : undefined}
            data-drawer-sizing={sizing}
            data-detail-open={panels.isDetailShown ? '' : undefined}
            style={panels.asideStyle}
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
                !panels.isFloating && !isSheet && 'py-default',
                panels.isDetailOverPage && 'relative',
              )}
              ref={trackRef}
              style={{ minWidth: panels.isFloating ? panels.asideWidth : 0 }}
            >
              {detail !== undefined ? (
                <DrawerDetailGroup
                  groupRef={groupRef}
                  panel={panels.detailPanel}
                  node={detail}
                  panelKey={detailKey}
                  shownWidth={panels.detailPx}
                  width={layout.detail.width}
                  dragMax={layout.detail.dragMax}
                  handleProps={detailWidths.handleProps}
                  resizeLabel={detailResizeLabel}
                  isOpen={isDetailOpen}
                  isParked={isDetailParked}
                  isOverlay={panels.isOverlay || panels.isDetailOverPage}
                  isFloating={panels.isDetailFloating}
                  isOverPage={panels.isDetailOverPage}
                  isInset={!isSheet}
                  mode={panels.isDetailOverPage ? 'overlay' : panels.mode}
                  columnWidth={column.width}
                  savedWidth={detailWidths.width}
                  {...dock.detailFocus}
                />
              ) : null}
              <div
                className={cn(
                  'flex w-3 shrink-0 justify-center',
                  panels.isOverlay && 'pointer-events-auto',
                  isContainerIdle && 'hidden',
                )}
              >
                {panels.isDockShown && dock.dockHandle !== null ? (
                  <SplitHandle {...dock.dockHandle} />
                ) : null}
              </div>
              <DrawerDockBox
                panel={panels.dockPanel}
                node={
                  <DockRebuiltContext.Provider value={isHandedOver}>
                    <DrawerDockNode
                      dockGrid={dockGrid}
                      frame={dock}
                      drawer={drawer}
                      isFloating={panels.isFloating}
                      moves={moves}
                      parked={parked}
                    />
                  </DockRebuiltContext.Provider>
                }
                panelKey={dockGrid === null ? drawerKey : dock.gridKey}
                isOpen={isOpen}
                isParked={isParked}
                isOverlay={panels.isOverlay}
                isFloating={panels.isFloating}
                isIdle={isContainerIdle}
                hasRightInset={hasRightInset}
                parkedWidth={layout.dock.width}
                setEdgeHost={edge.setHost}
                isGrid={dock.grid.isGrid}
                isFocused={dock.isSingleFocused}
              />
            </div>
          </aside>
          <DockRebuiltContext.Provider value={isHandedOver}>
            <DrawerColumnFoot
              dockGrid={dockGrid}
              drawer={drawer}
              moves={moves}
              rootRef={column.ref}
              parkedBottom={parkedBottom}
              coveringBottom={coveringBottom}
            />
          </DockRebuiltContext.Provider>
        </div>
      </DrawerContentContext.Provider>
    </DockPanelHostContext.Provider>
  );
};
