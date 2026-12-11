import { dispatchWindowEvent } from '../../shared/lib/dispatchWindowEvent';
import { useAppStore } from '../../store';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';
import { toggleTerminalDock } from './toggleTerminalDock';

export const RUN_MENU_EVENT = 'goodboy:open-run-menu';

let isPending = false;

export const consumeRunMenuRequest = (): boolean => {
  const wasPending = isPending;
  isPending = false;
  return wasPending;
};

export const requestRunMenu = (): void => {
  const state = useAppStore.getState();
  if (selectGridTool({ state, kind: 'terminal' }) === null) {
    isPending = true;
    toggleTerminalDock({ isToggle: false });
    return;
  }
  dispatchWindowEvent({ name: RUN_MENU_EVENT });
};
