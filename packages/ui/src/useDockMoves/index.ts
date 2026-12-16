import { useMemo, type RefObject } from 'react';
import type { DockIntakeSource } from '../dockIntake';
import type { DockDragSource } from '../dockDragContext';
import type { CanDropParams } from '../dockDropZonesOf';
import type { DockGridColumnBox } from '../dockGridColumnBox';
import type { DockGridSpec } from '../dockGridSpec';
import { useDockDrag } from '../useDockDrag';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly gridRef: RefObject<HTMLDivElement | null>;
  readonly spec: DockGridSpec | null;
  readonly boxes: ReadonlyArray<DockGridColumnBox>;
  readonly canDrop: (params: CanDropParams) => boolean;
  readonly boxesOf: (params: CanDropParams) => ReadonlyArray<DockGridColumnBox> | null;
};

export type DockMoves = {
  readonly drag: ReturnType<typeof useDockDrag>;
  readonly canMove: boolean;
  readonly sources: ReadonlyMap<string, DockDragSource>;
  readonly intake: DockIntakeSource;
};

const NO_COLUMNS: ReadonlyArray<ReadonlyArray<string>> = [];

const NO_KEYS: ReadonlyArray<string> = [];

export const useDockMoves = ({
  rootRef,
  gridRef,
  spec,
  boxes,
  canDrop,
  boxesOf,
}: Params): DockMoves => {
  const layoutKeys =
    spec === null ? NO_COLUMNS : spec.columns.map((column) => column.map((cell) => cell.key));
  const bottomKeys = spec?.bottom?.cells.map((cell) => cell.key) ?? NO_KEYS;
  const chosenKeys = Object.fromEntries(
    (spec?.columns ?? []).flatMap((column) =>
      column.flatMap((cell) => (cell.tabs === undefined ? [] : [[cell.key, cell.tabs.keys]])),
    ),
  );
  const onMove = spec?.onMove ?? null;
  const canMove = onMove !== null;
  const drag = useDockDrag({
    rootRef,
    gridRef,
    columns: layoutKeys,
    groups: chosenKeys,
    bottom: bottomKeys,
    bottomHeight: spec?.bottom?.height ?? null,
    boxes,
    canDrop,
    boxesOf,
    onMove,
    ...(spec?.scope !== undefined && { scope: spec.scope }),
    stage: spec?.stage ?? null,
  });
  const { start: startDrag, lift: liftDrag } = drag;
  const keyList = [
    ...boxes.flatMap((box) => box.panes.map((pane) => pane.key)),
    ...bottomKeys,
  ].join('/');
  const sources = useMemo(
    () =>
      new Map<string, DockDragSource>(
        canMove && keyList !== ''
          ? keyList.split('/').map((key) => [
              key,
              {
                onStart: ({ event }) => startDrag({ key, unit: 'cell', event }),
                onStartPanel: ({ key: panel, event }) =>
                  startDrag({ key: panel, unit: 'panel', event }),
                onLift: ({ element, key: panel }) =>
                  liftDrag({
                    key: panel ?? key,
                    unit: panel === undefined ? 'cell' : 'panel',
                    element,
                  }),
              },
            ])
          : [],
      ),
    [canMove, keyList, startDrag, liftDrag],
  );
  const { startIntake, liftIntake } = drag;
  const intake = useMemo(
    () => ({ start: startIntake, lift: liftIntake }),
    [startIntake, liftIntake],
  );
  return { drag, canMove, sources, intake };
};
