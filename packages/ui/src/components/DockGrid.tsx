import type { CSSProperties, ReactNode, RefObject } from 'react';
import { DockCellContext } from '../dockCellContext';
import { cn } from '../cn';
import type { DockGridColumnBox } from '../dockGridColumnBox';
import { dockGridTracksOf } from '../dockGridTracksOf';
import type { DockGridSpec } from '../dockGridSpec';
import type { ParkedCell } from '../yieldedGridOf';
import { DockDragContext } from '../dockDragContext';
import { DOCK_LANDED_OWN_FRAME } from '../dockLandedOwnFrame';
import { dockFoldedSourceOf } from '../dockFoldedSourceOf';
import { DOCK_RESTORE_SOURCE } from '../dockRestoreSource';
import { cellTabsOf } from '../dockCellTabsOf';
import { DockTabsContext, type DockTabs } from '../dockTabsContext';
import { useDockCellMemory } from '../useDockCellMemory';
import { useDockFoldReport } from '../useDockFoldReport';
import type { DockMoves } from '../useDockMoves';
import { DockCellTabs } from './DockCellTabs';
import { DockRowHandle } from './DockRowHandle';
import { SplitHandle, type SplitHandleProps } from './SplitHandle';

type Props = {
  readonly gridRef: RefObject<HTMLDivElement | null>;
  readonly spec: DockGridSpec;
  readonly cell: ReactNode;
  readonly columns: ReadonlyArray<DockGridColumnBox>;
  readonly handles: ReadonlyArray<SplitHandleProps | null>;
  readonly isFramed: boolean;
  readonly isFocusShown: boolean;
  readonly isFloating: boolean;
  readonly moves: DockMoves;
  readonly parked?: ReadonlyArray<ParkedCell>;
};

const SINGLE_TRACK = 'minmax(0,1fr)';

type TargetParams = {
  readonly target: EventTarget;
};

const isInTabStrip = ({ target }: TargetParams): boolean =>
  target instanceof Element && target.closest('[data-dock-cell-tabs]') !== null;

export const DockGrid = ({
  gridRef,
  spec,
  cell,
  columns,
  handles,
  isFramed,
  isFocusShown,
  isFloating,
  moves,
  parked = [],
}: Props) => {
  const tracks = dockGridTracksOf({ columns });
  const chosenKeys = Object.fromEntries(
    spec.columns.flatMap((column) =>
      column.flatMap((cell) => (cell.tabs === undefined ? [] : [[cell.key, cell.tabs.keys]])),
    ),
  );
  const { drag, canMove, sources } = moves;
  useDockFoldReport({
    ...(spec.scope !== undefined && { scope: spec.scope }),
    keys: spec.columns.flatMap((column) => column.map((cell) => cell.key)),
    columns,
    chosen: chosenKeys,
    onFold: spec.onFold,
  });
  const storedStacks = new Set(
    spec.columns.map((column) => column.map((cell) => cell.key).join('/')),
  );
  const { start: startDrag, lift: liftDrag } = drag;
  const { regainFocus, liveKeys, headed, kept, claim, takeFocus } = useDockCellMemory({
    spec,
    columns,
  });
  const focus = spec.focus;
  const isRestoreFirst = !canMove && spec.maximized != null;
  const parkedPaneOf = ({ cell: parkedCell }: ParkedCell) => (
    <div
      key={parkedCell.key}
      data-dock-parked={parkedCell.key}
      aria-hidden="true"
      className="pointer-events-none invisible absolute inset-0 flex min-h-0 min-w-0 flex-col overflow-clip"
    >
      {null}
      <DockDragContext.Provider value={null}>
        <DockTabsContext.Provider value={null}>
          <DockCellContext.Provider value={parkedCell.tabs?.active ?? parkedCell.key}>
            {cell}
          </DockCellContext.Provider>
        </DockTabsContext.Provider>
      </DockDragContext.Provider>
    </div>
  );
  const style: CSSProperties = isFramed
    ? { gridTemplateColumns: tracks.columns, gridTemplateRows: tracks.rows }
    : { gridTemplateColumns: SINGLE_TRACK, gridTemplateRows: SINGLE_TRACK };
  return (
    <div
      ref={gridRef}
      data-dock-grid=""
      tabIndex={-1}
      style={style}
      className="relative grid min-h-0 min-w-0 flex-1 focus-visible:outline-none"
    >
      {[
        ...parked.filter((entry) => entry.isBefore).map(parkedPaneOf),
        ...columns.flatMap((column, index) => {
          const handle = handles[index] ?? null;
          const gutter =
            index > 0 && isFramed ? (
              <div
                key={`gutter-${index}`}
                data-dock-gutter=""
                style={{ gridColumn: index * 2, gridRow: '1 / -1' }}
                className="flex min-h-0 justify-center"
              >
                {handle === null ? null : <SplitHandle {...handle} />}
              </div>
            ) : null;
          const panes = column.panes.map((pane, row) => {
            const cellTabs = cellTabsOf({
              spec,
              pane: { key: pane.key, tabs: pane.tabs ?? [] },
              focus,
              kept: kept[pane.key],
            });
            const { shown, isTabbed } = cellTabs;
            const isFocused = isFocusShown && spec.focus === shown;
            const isLifted =
              drag.liftedKey !== null &&
              cellTabs.keys.includes(drag.liftedKey) &&
              (drag.liftedUnit === 'cell' || cellTabs.count === 1);
            const isAlone = column.panes.length === 1;
            const foldedSource = canMove
              ? dockFoldedSourceOf({ shown, start: startDrag, lift: liftDrag })
              : null;
            const source = cellTabs.isDerived
              ? foldedSource
              : (sources.get(pane.key) ?? (isRestoreFirst ? DOCK_RESTORE_SOURCE : null));
            const tabsOfCell: DockTabs | null = isTabbed
              ? {
                  paneKey: pane.key,
                  options: cellTabs.options,
                  shown,
                  add: cellTabs.add,
                  onSelect: ({ key }) => {
                    if (!liveKeys.current.has(key) || !cellTabs.keys.includes(key)) {
                      return;
                    }
                    const active = document.activeElement;
                    if (
                      active instanceof Element &&
                      active.closest('[data-dock-cell-tabs]') !== null
                    ) {
                      regainFocus.current = pane.key;
                    }
                    spec.onFocus({ key });
                  },
                  takeFocus,
                  claim,
                }
              : null;
            return (
              <div
                key={pane.key}
                data-dock-pane={pane.key}
                data-dock-focus={shown}
                data-dock-tab-count={cellTabs.count}
                data-panel-focused={isFocused ? '' : undefined}
                data-dock-lifted={isLifted ? '' : undefined}
                tabIndex={-1}
                onFocusCapture={(event) => {
                  if (isInTabStrip({ target: event.target })) {
                    return;
                  }
                  spec.onFocus({ key: shown });
                }}
                onPointerDownCapture={(event) => {
                  if (isInTabStrip({ target: event.target })) {
                    return;
                  }
                  spec.onFocus({ key: shown });
                }}
                style={
                  isFramed
                    ? { gridColumn: index * 2 + 1, gridRow: isAlone ? '1 / -1' : row * 2 + 1 }
                    : undefined
                }
                className={cn(
                  'relative flex min-h-0 min-w-0 flex-col overflow-clip focus-visible:outline-none',
                  isFramed && 'rounded-frame border bg-drawer',
                  isFramed && (isFocused && !isLifted ? 'border-focus-ring' : 'border-frame-edge'),
                  isFramed && 'data-[dock-landed]:border-focus-ring',
                  isFramed && isFloating && 'shadow-xl',
                  !isFramed && DOCK_LANDED_OWN_FRAME,
                  isLifted && 'opacity-30 data-[dock-landed]:z-10 data-[dock-landed]:opacity-100',
                )}
              >
                {tabsOfCell !== null && !headed.has(pane.key) ? (
                  <DockCellTabs
                    options={tabsOfCell.options}
                    shown={shown}
                    onSelect={tabsOfCell.onSelect}
                  />
                ) : null}
                <DockDragContext.Provider value={source}>
                  <DockTabsContext.Provider value={tabsOfCell}>
                    <DockCellContext.Provider value={shown}>{cell}</DockCellContext.Provider>
                  </DockTabsContext.Provider>
                </DockDragContext.Provider>
              </div>
            );
          });
          const [top, bottom] = column.panes;
          const rowHandle =
            isFramed &&
            spec.onSplit !== undefined &&
            top !== undefined &&
            bottom !== undefined &&
            storedStacks.has(`${top.key}/${bottom.key}`) ? (
              <DockRowHandle
                key={`row-${index}`}
                gridRef={gridRef}
                gridColumn={index * 2 + 1}
                keys={[top.key, bottom.key]}
                topWeight={top.weight}
                bottomWeight={bottom.weight}
                onSplit={spec.onSplit}
              />
            ) : null;
          return [
            ...(gutter === null ? [] : [gutter]),
            ...panes,
            ...(rowHandle === null ? [] : [rowHandle]),
          ];
        }),
        ...parked.filter((entry) => !entry.isBefore).map(parkedPaneOf),
      ]}
    </div>
  );
};
