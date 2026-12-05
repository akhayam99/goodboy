import { useRef, type ComponentProps } from 'react';
import { DockDragNote } from '../components/DockDragNote';
import { DockDropGhost } from '../components/DockDropGhost';
import { DockGrid } from '../components/DockGrid';
import { useDockMoves } from '../useDockMoves';

type GridProps = ComponentProps<typeof DockGrid>;

type Props = Omit<GridProps, 'moves'> & {
  readonly canDrop: Parameters<typeof useDockMoves>[0]['canDrop'];
  readonly boxesOf: Parameters<typeof useDockMoves>[0]['boxesOf'];
};

export const DockGridHarness = ({ canDrop, boxesOf, ...grid }: Props) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const moves = useDockMoves({
    rootRef,
    gridRef: grid.gridRef,
    spec: grid.spec,
    boxes: grid.columns,
    canDrop,
    boxesOf,
  });
  return (
    <div
      ref={rootRef}
      data-dock-scene=""
      tabIndex={-1}
      onKeyDownCapture={(event) => moves.drag.onKeyDown({ event })}
    >
      <DockGrid {...grid} moves={moves} />
      {moves.drag.liftedKey === null ? null : <DockDropGhost store={moves.drag.store} />}
      <DockDragNote text={moves.drag.note} />
    </div>
  );
};
