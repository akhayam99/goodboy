import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { BrowserTab } from '../../../store/slices/browser/types';
import { workspaceBrowserScope } from '../../../store/slices/browser/workspaceBrowserScope';

type WorkspaceBrowserTabsRow = {
  readonly scope: SessionId;
  readonly tabs: ReadonlyArray<BrowserTab>;
};

const NO_TABS: ReadonlyArray<BrowserTab> = [];

export const useWorkspaceBrowserTabsRow = (): WorkspaceBrowserTabsRow | null => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const scope = workspaceId === null ? null : workspaceBrowserScope({ workspaceId });
  const tabs = useAppStore((state) =>
    scope === null ? NO_TABS : (state.browserSessionTabs[scope] ?? NO_TABS),
  );
  return useMemo(() => (scope === null ? null : { scope, tabs }), [scope, tabs]);
};
