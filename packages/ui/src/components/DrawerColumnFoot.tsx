import type { ReactNode, RefObject } from 'react';
import type { DockBottomSpec, DockGridSpec } from '../dockGridSpec';
import type { DockMoves } from '../useDockMoves';
import { DockBottom } from './DockBottom';
import { DockDragNote } from './DockDragNote';
import { DockDropGhost } from './DockDropGhost';

type Props = {
  readonly dockGrid: DockGridSpec | null;
  readonly drawer: ReactNode;
  readonly moves: DockMoves;
  readonly rootRef: RefObject<HTMLElement | null>;
  readonly parkedBottom: DockBottomSpec | null;
  readonly coveringBottom: string | null;
};

export const DrawerColumnFoot = ({
  dockGrid,
  drawer,
  moves,
  rootRef,
  parkedBottom,
  coveringBottom,
}: Props) => {
  const bottom = dockGrid?.bottom ?? parkedBottom;
  return (
    <>
      {dockGrid === null || bottom === null ? null : (
        <DockBottom
          spec={bottom}
          cell={drawer}
          moves={moves}
          rootRef={rootRef}
          focus={dockGrid.focus}
          onFocus={dockGrid.onFocus}
          isParked={dockGrid.bottom === undefined}
          coveringKey={coveringBottom}
        />
      )}
      {moves.drag.liftedKey === null ? null : <DockDropGhost store={moves.drag.store} />}
      <DockDragNote text={moves.drag.note} />
    </>
  );
};
