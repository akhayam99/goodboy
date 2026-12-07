import { useAppStore } from '../../store';
import { dockPlaceMoveOf } from '../../store/slices/drawer/dockPlaceMoveOf';
import { moveShellPanel } from '../../shared/shellFocus/moveShellPanel';

export const moveTerminalPlace = async (): Promise<boolean> => {
  const place = dockPlaceMoveOf({ grid: useAppStore.getState().drawerGrid, kind: 'terminal' });
  if (place === null) {
    return false;
  }
  return moveShellPanel({
    key: 'terminal',
    unit: 'panel',
    target: place.target,
    isKeyboard: true,
  });
};
