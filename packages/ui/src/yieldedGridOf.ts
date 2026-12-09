import { DOCK_GRID_CAP } from './dockGridCap';
import type { DockBottomSpec, DockGridCell, DockGridSpec } from './dockGridSpec';
import { DRAWER_TIERS } from './drawerGeometry';

const YIELD_WIDTH_PX = DRAWER_TIERS.tool.max;

type Params = {
  readonly spec: DockGridSpec | null;
};

export type ParkedCell = {
  readonly cell: DockGridCell;
  readonly isBefore: boolean;
};

type YieldedGrid = {
  readonly spec: DockGridSpec | null;
  readonly isYielded: boolean;
  readonly isMaximized: boolean;
  readonly parked: ReadonlyArray<ParkedCell>;
  readonly parkedBottom: DockBottomSpec | null;
  readonly coveringBottom: string | null;
};

const NONE = { parked: [], parkedBottom: null, coveringBottom: null } as const;

type CellParams = {
  readonly cell: DockGridCell;
  readonly key: string;
};

type ColumnsParams = {
  readonly columns: ReadonlyArray<ReadonlyArray<DockGridCell>>;
  readonly extra: ReadonlyArray<DockGridCell>;
};

const hasKey = ({ cell, key }: CellParams): boolean =>
  cell.key === key || cell.tabs?.keys.includes(key) === true;

type WidenParams = {
  readonly cell: DockGridCell;
};

const widened = ({ cell }: WidenParams): DockGridCell => ({ ...cell, savedWidth: YIELD_WIDTH_PX });

const columnsWith = ({
  columns,
  extra,
}: ColumnsParams): ReadonlyArray<ReadonlyArray<DockGridCell>> =>
  extra.reduce<ReadonlyArray<ReadonlyArray<DockGridCell>>>((placed, cell) => {
    if (placed.length < DOCK_GRID_CAP.columns) {
      return [...placed, [cell]];
    }
    const at = placed.findIndex((column) => column.length < DOCK_GRID_CAP.rows);
    if (at < 0) {
      return placed;
    }
    return placed.map((column, index) => (index === at ? [...column, cell] : column));
  }, columns);

type FrameParams = {
  readonly spec: DockGridSpec;
};

const frameOf = ({ spec }: FrameParams) =>
  ({
    focus: spec.focus,
    onFocus: spec.onFocus,
    ...(spec.scope !== undefined && { scope: spec.scope }),
    ...(spec.onClose !== undefined && { onClose: spec.onClose }),
    ...(spec.onMaximize !== undefined && { onMaximize: spec.onMaximize }),
    ...(spec.onRestore !== undefined && { onRestore: spec.onRestore }),
  }) satisfies Partial<DockGridSpec>;

export const yieldedGridOf = ({ spec }: Params): YieldedGrid => {
  if (spec === null) {
    return { spec, isYielded: false, isMaximized: false, ...NONE };
  }
  const maximized = spec.maximized ?? null;
  const inColumns = spec.columns.flat();
  const every = [...inColumns, ...(spec.bottom?.cells ?? [])];
  const target =
    maximized === null ? undefined : inColumns.find((cell) => hasKey({ cell, key: maximized }));
  if (target !== undefined && maximized !== null) {
    const at = inColumns.indexOf(target);
    return {
      spec: { ...frameOf({ spec }), maximized, columns: [[widened({ cell: target })]] },
      isYielded: true,
      isMaximized: true,
      parked: inColumns.flatMap((cell, index) =>
        cell === target ? [] : [{ cell, isBefore: index < at }],
      ),
      parkedBottom: spec.bottom ?? null,
      coveringBottom: null,
    };
  }
  const covering =
    maximized === null
      ? undefined
      : (spec.bottom?.cells ?? []).find((cell) => hasKey({ cell, key: maximized }));
  if (covering !== undefined) {
    return {
      spec,
      isYielded: false,
      isMaximized: true,
      parked: [],
      parkedBottom: null,
      coveringBottom: covering.key,
    };
  }
  if (spec.isPageYielded !== true || every.length === 0) {
    return { spec, isYielded: false, isMaximized: false, ...NONE };
  }
  const columns = columnsWith({
    columns: spec.columns.map((column) => column.map((cell) => widened({ cell }))),
    extra: (spec.bottom?.cells ?? []).map((cell) => widened({ cell })),
  });
  return {
    spec: {
      ...frameOf({ spec }),
      columns,
      ...(spec.splits !== undefined && { splits: spec.splits }),
      ...(spec.foldOrder !== undefined && { foldOrder: spec.foldOrder }),
    },
    isYielded: true,
    isMaximized: false,
    ...NONE,
  };
};
