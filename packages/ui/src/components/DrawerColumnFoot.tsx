import type { ReactNode, RefObject } from 'react';
import type { DockGridSpec } from '../dockGridSpec';
import type { DockMoves } from '../useDockMoves';
import { DockBottom } from './DockBottom';
import { DockDragNote } from './DockDragNote';
import { DockDropGhost } from './DockDropGhost';

type Props = {
  readonly dockGrid: DockGridSpec | null;
  readonly drawer: ReactNode;
  readonly moves: DockMoves;
  readonly rootRef: RefObject<HTMLElement | null>;
};

export const DrawerColumnFoot = ({ dockGrid, drawer, moves, rootRef }: Props) => (
  <>
    {dockGrid?.bottom === undefined ? null : (
      <DockBottom
        spec={dockGrid.bottom}
        cell={drawer}
        moves={moves}
        rootRef={rootRef}
        focus={dockGrid.focus}
        onFocus={dockGrid.onFocus}
      />
    )}
    {moves.drag.liftedKey === null ? null : <DockDropGhost store={moves.drag.store} />}
    <DockDragNote text={moves.drag.note} />
  </>
);
