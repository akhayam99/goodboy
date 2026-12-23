import { useAppStore } from '../../store';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';

type Params = {
  readonly isWide: boolean;
};

export const openAssistantDock = ({ isWide }: Params): void => {
  const state = useAppStore.getState();
  if (selectGridTool({ state, kind: 'assistant' }) === null) {
    state.openDrawer({ kind: 'assistant', sessionId: null, payload: null });
  }
  if (isWide) {
    state.maximizeDock({ kind: 'assistant' });
  }
};
