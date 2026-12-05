import { useAppStore } from '../../store';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';

export const hideTerminalDock = (): void => {
  const state = useAppStore.getState();
  const entry = selectGridTool({ state, kind: 'terminal' });
  if (entry !== null) {
    state.closeDrawerEntry({ entry });
  }
};
