import { useMemo } from 'react';
import { useAppStore } from '../../../store';
import type { BrowserTab } from '../../../store/slices/browser/types';
import { workspaceBrowserScope } from '../../../store/slices/browser/workspaceBrowserScope';
import { WORKSPACE_BROWSER_TITLE } from '../../../features/browser/workspaceBrowserTitle';
import type { BrowserPageSession } from '../../../features/browser/types';

const NO_TABS: ReadonlyArray<BrowserTab> = [];

export const useWorkspaceBrowserRow = (): BrowserPageSession | null => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const scope = workspaceId === null ? null : workspaceBrowserScope({ workspaceId });
  const tabs = useAppStore((state) =>
    scope === null ? NO_TABS : (state.browserSessionTabs[scope] ?? NO_TABS),
  );
  return useMemo(
    () =>
      scope === null
        ? null
        : { sessionId: scope, title: WORKSPACE_BROWSER_TITLE, projectId: null, tabs },
    [scope, tabs],
  );
};
