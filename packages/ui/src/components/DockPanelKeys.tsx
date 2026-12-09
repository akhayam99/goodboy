import { useContext } from 'react';
import { DockCellContext } from '../dockCellContext';
import { DOCK_BOTTOM_CAP } from '../dockGridCap';
import { DockPanelHostContext } from '../dockPanelHostContext';
import { Maximize, PanelBottom, PanelRight, Restore } from '../icons';
import { ICON_SIZE } from '../iconSize';
import { IconButton } from './IconButton';

export const DockPanelKeys = () => {
  const host = useContext(DockPanelHostContext);
  const key = useContext(DockCellContext);
  if (host === null || key === null) {
    return null;
  }
  const { onMove, onMaximize, onRestore } = host;
  const isBottom = host.bottomKeys.includes(key);
  const canMove =
    !host.isYielded &&
    onMove !== undefined &&
    (isBottom || host.bottomKeys.length < DOCK_BOTTOM_CAP);
  return (
    <>
      {canMove ? (
        <IconButton
          icon={isBottom ? PanelRight : PanelBottom}
          label={isBottom ? 'Move to the right' : 'Move to the bottom'}
          variant="ghost"
          iconSize={ICON_SIZE.control}
          onClick={() =>
            void onMove({
              key,
              unit: 'panel',
              target: isBottom ? { at: 'page' } : { at: 'bottom', index: host.bottomKeys.length },
              isKeyboard: true,
            })
          }
        />
      ) : null}
      {host.isMaximized && onRestore !== undefined ? (
        <IconButton
          icon={Restore}
          label="Restore"
          variant="ghost"
          iconSize={ICON_SIZE.control}
          onClick={onRestore}
        />
      ) : null}
      {!host.isYielded && onMaximize !== undefined ? (
        <IconButton
          icon={Maximize}
          label="Maximize"
          variant="ghost"
          iconSize={ICON_SIZE.control}
          onClick={() => onMaximize({ key })}
        />
      ) : null}
    </>
  );
};
