import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { DropChip, DropMarks } from '@goodboy/ui/drop-marks';
import { pinDragStore } from './pinDragStore';
import { pinMarksOf } from './pinMarksOf';

export const PinDropGhost = () => {
  const view = useSyncExternalStore(
    (listener) => pinDragStore.subscribe({ listener }),
    pinDragStore.get,
  );
  if (view === null || !view.isInSidebar) {
    return null;
  }
  const { marks, armedId } = pinMarksOf({ hover: view.hover });
  return createPortal(
    <div data-pin-drop="" className="pointer-events-none fixed inset-0 z-drag">
      <DropMarks marks={marks} armedId={armedId} />
      {view.isKeyboard ? null : (
        <DropChip
          x={view.x}
          y={view.y}
          title={view.title}
          sentence={view.hover === null ? null : view.hover.words}
        />
      )}
    </div>,
    document.body,
  );
};
