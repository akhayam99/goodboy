import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { DropChip, DropMarks } from '@goodboy/ui/drop-marks';
import type { TerminalPanelKey } from '../../../store/slices/drawer/state';
import { terminalShellDragStore } from './terminalShellDragStore';
import { terminalShellMarksOf } from './terminalShellMarksOf';

type Props = {
  readonly panelKey: TerminalPanelKey;
};

export const TerminalShellDropGhost = ({ panelKey }: Props) => {
  const view = useSyncExternalStore(
    (listener) => terminalShellDragStore.subscribe({ listener }),
    terminalShellDragStore.get,
  );
  if (view === null || view.panelKey !== panelKey) {
    return null;
  }
  const { marks, armedId } = terminalShellMarksOf({
    targets: view.targets,
    hover: view.hover,
    isTorn: view.isTorn,
    isPreview: view.isPreview,
  });
  return createPortal(
    <div data-terminal-shell-drop="" className="pointer-events-none fixed inset-0 z-drag">
      <DropMarks marks={marks} armedId={armedId} />
      {view.isTorn ? (
        <DropChip
          x={view.x}
          y={view.y}
          title={view.tab.title}
          sentence={view.hover === null ? null : view.hover.words}
        />
      ) : null}
    </div>,
    document.body,
  );
};
