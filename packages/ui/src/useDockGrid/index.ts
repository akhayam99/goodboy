import { dockFoldedOf, dockGhostOf } from '../dockGhostOf';
import { dockKeepsLoners } from '../dockKeepsLoners';
import { dockLandingProbe, type DockLanding, type DockLandingInput } from '../dockLandingProbe';
import { dockRectOf } from '../dockRectOf';
import { useCallback, useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { dockFitProbe } from '../dockFitProbe';
import { dockFrameProbe, type DockFrameAnswer, type DockFrameParams } from '../dockFrameProbe';
import { dockFloatProbe, type DockFloatParams } from '../dockFloatProbe';
import { dockGridFrameOf, type DockGridFrame, type SolvedDockFrame } from '../dockGridFrameOf';
import type { DockGridColumnBox } from '../dockGridColumnBox';
import { dockGridSpanOf } from '../dockGridSpanOf';
import { dockGridTracksOf } from '../dockGridTracksOf';
import { dockLeadSizingOf } from '../dockLeadSizingOf';
import { dockMergedCellOf } from '../dockMergedCellOf';
import { dockSplitKeyOf } from '../dockSplitKeyOf';
import type { CanDropParams, DockRect } from '../dockDropZonesOf';
import type { ShellFrameDock } from '../shellFrameOf';
import { dockMoveFits } from '../dockMoveFits';
import { DOCK_FOCUS_DETAIL, type DockGridCell, type DockGridSpec } from '../dockGridSpec';
import { DRAWER_TIERS, type DrawerPlacement, type DrawerSizing } from '../drawerGeometry';
import { routedHandleOf } from '../routedHandleOf';
import { savedHandleOf } from '../savedHandleOf';
import { unmeasuredDockGridOf } from '../unmeasuredDockGridOf';
import type { DrawerTierWidthSet } from '../useDrawerTierWidthSet';
import type { SplitHandleProps } from '../components/SplitHandle';

type Preview = (width: number) => void;

type SolvedPane = {
  readonly id: string;
  readonly sizing: DrawerSizing;
  readonly savedWidth: number;
  readonly rowMin?: number;
  readonly tabs?: ReadonlyArray<string>;
};

export type DockSolveParams = {
  readonly columnWidth: number;
  readonly columnHeight?: number;
  readonly foldOrder?: ReadonlyArray<string>;
  readonly railWidth: number;
  readonly canPush: boolean;
  readonly pageMinWidth?: number;
  readonly detail: SolvedPane | null;
  readonly columns: ReadonlyArray<{
    readonly panes: ReadonlyArray<SolvedPane>;
    readonly split?: number;
  }>;
};

type DetailSpec = {
  readonly isShown: boolean;
  readonly sizing: DrawerSizing;
  readonly savedWidth: number;
};

type Params = {
  readonly columns: ReadonlyArray<ReadonlyArray<DockGridCell>>;
  readonly extraCells?: ReadonlyArray<DockGridCell>;
  readonly splits: Readonly<Record<string, number>>;
  readonly cellCount: number;
  readonly onResize: DockGridSpec['onResize'];
  readonly columnWidth: number | null;
  readonly columnHeight?: number | null;
  readonly foldOrder?: ReadonlyArray<string>;
  readonly railWidth: number;
  readonly placement: DrawerPlacement;
  readonly detail: DetailSpec;
  readonly tiers: DrawerTierWidthSet;
  readonly route: MutableRefObject<Preview>;
  readonly previewDock: Preview;
  readonly solve: (params: DockSolveParams) => SolvedDockFrame;
  readonly pageMinWidth?: number;
  readonly resizeLabel: string;
};

type DockGridLayout = {
  readonly cellCount: number;
  readonly frame: DockGridFrame;
  readonly isGrid: boolean;
  readonly gridRef: RefObject<HTMLDivElement | null>;
  readonly handles: ReadonlyArray<SplitHandleProps | null>;
  readonly canDrop: (params: CanDropParams) => boolean;
  readonly boxesOf: (params: CanDropParams) => ReadonlyArray<DockGridColumnBox> | null;
};

type ColumnsParams = {
  readonly columns: ReadonlyArray<ReadonlyArray<DockGridCell>>;
};

type ShapeParams = ColumnsParams & {
  readonly pageMinWidth?: number;
};

type KeysParams = {
  readonly keys: ReadonlyArray<string>;
};

type ColumnPreviewParams = {
  readonly index: number;
  readonly width: number;
  readonly from: ReadonlyArray<DockGridColumnBox>;
};

type CellParams = {
  readonly cell: DockGridCell;
};

const NO_GRID: DockRect = { x: 0, y: 0, width: 0, height: 0 };

type ShellDockParams = {
  readonly solved: SolvedDockFrame | null;
  readonly detailFallback: Parameters<typeof dockGridFrameOf>[0]['detailFallback'];
};

const shellDockOf = ({ solved, detailFallback }: ShellDockParams): ShellFrameDock =>
  solved === null
    ? { boxes: [], mode: 'push' }
    : { boxes: dockGridFrameOf({ solved, detailFallback }).columns, mode: solved.mode };

export const useDockGrid = ({
  columns: stored,
  extraCells = [],
  splits,
  cellCount,
  onResize,
  columnWidth,
  columnHeight = null,
  foldOrder,
  railWidth,
  placement,
  detail,
  tiers,
  route,
  previewDock,
  solve,
  pageMinWidth,
  resizeLabel,
}: Params): DockGridLayout => {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const columns = stored.map((column) => column.map((cell) => dockMergedCellOf({ cell })));
  const savedWidthOf = ({ cell }: CellParams): number =>
    cell.savedWidth ?? DRAWER_TIERS[cell.sizing].fallback;
  const sizingOf = new Map(columns.flat().map((cell) => [cell.key, cell.sizing] as const));
  const leadOf = ({ keys }: KeysParams): DrawerSizing =>
    dockLeadSizingOf({ sizings: keys.map((key) => sizingOf.get(key) ?? 'side') });
  const isAnyShown = columns.length > 0 || detail.isShown;
  const solveShape = ({
    columns: shape,
    pageMinWidth: minWidth = pageMinWidth,
  }: ShapeParams): SolvedDockFrame | null =>
    columnWidth === null
      ? null
      : solve({
          columnWidth,
          ...(columnHeight !== null && { columnHeight }),
          ...(foldOrder !== undefined && { foldOrder }),
          railWidth,
          canPush: placement !== 'overlay',
          ...(minWidth !== undefined && { pageMinWidth: minWidth }),
          detail: detail.isShown
            ? { id: DOCK_FOCUS_DETAIL, sizing: detail.sizing, savedWidth: detail.savedWidth }
            : null,
          columns: shape.map((column) => ({
            panes: column.map((cell) => ({
              id: cell.key,
              sizing: cell.sizing,
              savedWidth: savedWidthOf({ cell }),
              ...(cell.rowMin !== undefined && { rowMin: cell.rowMin }),
              ...(cell.tabs !== undefined && { tabs: cell.tabs.keys }),
            })),
            split: splits[dockSplitKeyOf({ keys: column.map((cell) => cell.key) })],
          })),
        });
  const solveColumns = ({ columns: shape }: ColumnsParams): SolvedDockFrame | null =>
    isAnyShown ? solveShape({ columns: shape }) : null;
  const solved = solveColumns({ columns });
  const detailFallback = {
    width: detail.savedWidth,
    dragMax: DRAWER_TIERS[detail.sizing].max,
  };
  const frame =
    solved === null
      ? unmeasuredDockGridOf({ columns, savedWidthOf, detail: detailFallback, placement })
      : dockGridFrameOf({ solved, detailFallback });
  const isGrid = cellCount > 1;
  const baseOf = new Map(
    [...stored.flat(), ...extraCells].flatMap((cell) => [
      [cell.key, { ...cell, tabs: undefined }] as const,
      ...(cell.tabs?.members ?? []).map((member) => [member.key, member] as const),
    ]),
  );
  const layoutCellsOf = ({
    columns: keys,
    groups,
  }: CanDropParams): ReadonlyArray<ReadonlyArray<DockGridCell>> =>
    keys.map((column) =>
      column.flatMap((key) => {
        const base = baseOf.get(key);
        if (base === undefined) {
          return [];
        }
        const chosen = groups[key];
        if (chosen === undefined || chosen.length < 2) {
          return [dockMergedCellOf({ cell: base })];
        }
        const members = chosen.flatMap((member) =>
          member === key ? [] : (baseOf.get(member) ?? []),
        );
        return [
          dockMergedCellOf({
            cell: { ...base, tabs: { keys: chosen, active: chosen[0] ?? key, members } },
          }),
        ];
      }),
    );
  const loners = new Set(
    [...stored.flat(), ...extraCells].flatMap((cell) =>
      cell.canGroup === false ? [cell.key] : [],
    ),
  );
  const canDrop = ({ columns: keys, groups, bottom }: CanDropParams): boolean => {
    if (!dockKeepsLoners({ layout: { groups, bottom }, loners })) {
      return false;
    }
    const next = solveColumns({ columns: layoutCellsOf({ columns: keys, groups }) });
    return solved === null || next === null || dockMoveFits({ now: solved, next });
  };
  const boxesOf = ({
    columns: keys,
    groups,
  }: CanDropParams): ReadonlyArray<DockGridColumnBox> | null => {
    const next = solveColumns({ columns: layoutCellsOf({ columns: keys, groups }) });
    return next === null ? null : dockGridFrameOf({ solved: next, detailFallback }).columns;
  };
  const landingOf = ({ columns: keys, groups, key }: DockLandingInput): DockLanding => {
    if (!canDrop({ columns: keys, groups })) {
      return { isFitting: false, rect: null };
    }
    const element = gridRef.current;
    const moved = boxesOf({ columns: keys, groups });
    if (element === null || moved === null) {
      return { isFitting: true, rect: null };
    }
    const ghost = dockGhostOf({
      boxes: moved,
      dock: dockRectOf({ element }),
      key,
      groups,
    });
    const known = new Set(
      dockFoldedOf({ boxes: frame.columns, groups }).map((fold) => `${fold.key}>${fold.into}`),
    );
    const folds = dockFoldedOf({ boxes: moved, groups }).filter(
      (fold) => !known.has(`${fold.key}>${fold.into}`),
    );
    return folds.length > 0
      ? { isFitting: false, rect: null }
      : {
          isFitting: true,
          rect: ghost.rect,
          ...(ghost.places !== undefined && { places: ghost.places }),
        };
  };
  const landingRef = useRef(landingOf);
  landingRef.current = landingOf;
  useEffect(
    () =>
      dockLandingProbe.publish({
        probe: ({ columns: keys, groups, key }) =>
          landingRef.current({ columns: keys, groups, key }),
      }),
    [],
  );
  const floats = ({ columns: cells }: DockFloatParams): boolean => {
    const next = solveShape({ columns: cells });
    return next !== null && next.mode === 'over';
  };
  const floatsRef = useRef(floats);
  floatsRef.current = floats;
  useEffect(
    () =>
      dockFloatProbe.publish({
        probe: ({ columns: cells }) => floatsRef.current({ columns: cells }),
      }),
    [],
  );
  const frameOf = ({
    pageMinWidth: minWidth,
    layout,
    without,
  }: DockFrameParams): DockFrameAnswer | null => {
    const element = gridRef.current;
    const now = solved;
    const kept = columns
      .map((column) =>
        column.filter((cell) => cell.key !== without || (cell.tabs?.keys.length ?? 0) > 1),
      )
      .filter((column) => column.length > 0);
    if (layout === undefined && (element === null || now === null)) {
      return null;
    }
    const cells = layout === undefined ? kept : layoutCellsOf(layout);
    const next = solveShape({ columns: cells, pageMinWidth: minWidth });
    if (next === null) {
      return null;
    }
    return {
      grid: element === null ? NO_GRID : dockRectOf({ element }),
      now: shellDockOf({ solved: now, detailFallback }),
      next: shellDockOf({ solved: next, detailFallback }),
    };
  };
  const frameRef = useRef(frameOf);
  frameRef.current = frameOf;
  useEffect(
    () =>
      dockFrameProbe.publish({
        probe: ({ pageMinWidth: minWidth, layout, without }) =>
          frameRef.current({ pageMinWidth: minWidth, layout, without }),
      }),
    [],
  );
  const dropRef = useRef(canDrop);
  dropRef.current = canDrop;
  useEffect(() => {
    if (!isGrid) {
      return undefined;
    }
    return dockFitProbe.publish({
      probe: ({ columns: keys, groups }) => dropRef.current({ columns: keys, groups }),
    });
  }, [isGrid]);
  const boxes = frame.columns;
  const previewColumn = useCallback(
    ({ index, width, from }: ColumnPreviewParams) => {
      const next = from.map((box, at) => (at === index ? { ...box, width } : box));
      gridRef.current?.style.setProperty(
        'grid-template-columns',
        dockGridTracksOf({ columns: next }).columns,
      );
      previewDock(dockGridSpanOf({ columns: next }));
    },
    [previewDock],
  );
  const previewOf =
    ({ index }: Pick<ColumnPreviewParams, 'index'>): Preview =>
    (width) =>
      previewColumn({ index, width, from: boxes });
  const handles = boxes.map((box, index) => {
    const keys = box.panes.map((pane) => pane.key);
    const sizing = leadOf({ keys });
    const routed = routedHandleOf({
      handle: savedHandleOf({
        handle: tiers[sizing].handleProps,
        key: keys.find((key) => sizingOf.get(key) === sizing) ?? null,
        baseWidth: DRAWER_TIERS[sizing].fallback,
        onResize,
      }),
      route,
      preview: previewOf({ index }),
    });
    return {
      ...routed,
      value: box.width,
      max: Math.max(routed.min, box.dragMax),
      side: 'right',
      ariaLabel: index === 0 ? resizeLabel : `${resizeLabel} ${index + 1}`,
    } satisfies SplitHandleProps;
  });
  return {
    cellCount,
    frame,
    isGrid,
    gridRef,
    handles,
    canDrop,
    boxesOf,
  };
};
