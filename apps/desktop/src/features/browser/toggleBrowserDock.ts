import { isOffered } from '../../shared/platform/isOffered';
import { useAppStore } from '../../store';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';

type Params = {
  readonly isToggle: boolean;
};

export const toggleBrowserDock = ({ isToggle }: Params): void => {
  const state = useAppStore.getState();
  if (!isOffered({ thing: 'browserPane' }) || state.currentWorkspaceId === null) {
    return;
  }
  const shown = selectGridTool({ state, kind: 'browser' });
  if (shown !== null) {
    if (isToggle) {
      state.closeDrawerEntry({ entry: shown });
    }
    return;
  }
  const sessionId = state.appStudio === null ? state.currentSessionId : null;
  state.openDrawer(
    sessionId === null
      ? { kind: 'browser', sessionId: null, payload: null }
      : { kind: 'browser', sessionId, payload: null },
  );
};
