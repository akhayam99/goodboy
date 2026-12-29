import type { SessionId } from '@goodboy/types';
import { isWindows } from '../../shared/platform/isWindows';
import { useAppStore } from '../../store';
import { scopeWorkspaceOf } from '../../store/slices/browser/scopeWorkspaceOf';
import { selectDockDrawer } from '../../store/slices/drawer/selectDockDrawer';

type Params = {
  readonly sessionId: SessionId;
};

export const showBrowser = ({ sessionId }: Params): void => {
  if (isWindows()) {
    return;
  }
  const state = useAppStore.getState();
  const owner = scopeWorkspaceOf({ sessionId }) === null ? sessionId : null;
  const drawer = selectDockDrawer({ state });
  if (drawer?.kind === 'browser' && drawer.sessionId === owner) {
    return;
  }
  state.openDrawer(
    owner === null
      ? { kind: 'browser', sessionId: null, payload: null }
      : { kind: 'browser', sessionId: owner, payload: null },
  );
};
