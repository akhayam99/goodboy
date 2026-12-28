import { useEffect } from 'react';
import { usePaneDrag } from '@goodboy/ui';
import { RowLift } from '@goodboy/ui/row-drag';
import { usePinDragView } from '../hooks/usePinDragView';
import { pinDrag } from './pinDrag';
import { pinWordOf } from './pinWordOf';

const findSlot = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('[data-shell-rail] [data-session-row][data-row-slot]');

export const PinDropGhost = () => {
  const { start, lift } = usePaneDrag();
  const view = usePinDragView();
  useEffect(() => pinDrag.bindPane({ pane: { start, lift } }), [start, lift]);
  if (view === null || view.lift === null) {
    return null;
  }
  return (
    <RowLift
      source={view.lift}
      point={pinDrag.point}
      word={pinWordOf({ view })}
      isHidden={!view.isInSidebar}
      isOffPlace={view.isOffPlace}
      isSettling={view.isSettling}
      settleKey={view.hover?.id ?? ''}
      findSlot={findSlot}
      onSettled={pinDrag.landed}
    />
  );
};
