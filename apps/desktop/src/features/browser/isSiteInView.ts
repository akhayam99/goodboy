import type { SessionId } from '@goodboy/types';
import { scopeWorkspaceOf } from '../../store/slices/browser/scopeWorkspaceOf';
import { selectGridTool } from '../../store/slices/drawer/selectGridTool';
import type { AppStore } from '../../store/store';
import { browserShownOf } from '../commands/map/browserShownOf';
import { originOf } from './originOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly url: string;
};

export const isSiteInView = ({ state, sessionId, url }: Params): boolean => {
  const panel = selectGridTool({ state, kind: 'browser' });
  const workspaceId = scopeWorkspaceOf({ sessionId });
  const isPanelHere =
    panel !== null &&
    (workspaceId === null
      ? panel.sessionId === sessionId
      : panel.sessionId === null && state.currentWorkspaceId === workspaceId);
  if (!isPanelHere) {
    return false;
  }
  const { shown } = browserShownOf({ state, sessionId });
  return shown !== null && originOf({ url: shown.tab.url }) === originOf({ url });
};
