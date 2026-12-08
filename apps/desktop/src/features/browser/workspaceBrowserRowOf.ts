import type { SessionId } from '@goodboy/types';
import type { BrowserTab } from '../../store/slices/browser/types';
import type { BrowserPageSession } from './types';
import { WORKSPACE_BROWSER_TITLE } from './workspaceBrowserTitle';

type Params = {
  readonly row: { readonly scope: SessionId; readonly tabs: ReadonlyArray<BrowserTab> } | null;
};

export const workspaceBrowserRowOf = ({ row }: Params): BrowserPageSession | null => {
  if (row === null) {
    return null;
  }
  return { sessionId: row.scope, title: WORKSPACE_BROWSER_TITLE, projectId: null, tabs: row.tabs };
};
