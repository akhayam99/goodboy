import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { browserPageData, type BrowserPageData } from '../../browserPageData';
import { browserPinProjectIds } from '../../browserPinProjectIds';
import { browserScopeSessions } from '../../browserScopeSessions';
import { pinProjectOf } from '../../pinProjectOf';
import { useBrowserWorkspaceTabs } from '../../../../shared/hooks/useBrowserWorkspaceTabs';
import { useWorkspaceBrowserTabsRow } from '../../../../shared/hooks/useWorkspaceBrowserTabsRow';
import { workspaceBrowserRowOf } from '../../workspaceBrowserRowOf';

type Params = {
  readonly sessionId: SessionId | null;
  readonly isReload?: boolean;
};

const NO_TABS: ReadonlyArray<BrowserTab> = [];

export const useBrowserPage = ({ sessionId, isReload = true }: Params): BrowserPageData => {
  const sessions = useAppStore(useShallow((state) => browserScopeSessions({ state })));
  const tabsOf = useAppStore(
    useShallow((state) =>
      sessions.map((session) => state.browserSessionTabs[session.id] ?? NO_TABS),
    ),
  );
  const projectOf = useAppStore(
    useShallow((state) =>
      sessions.map((session) => pinProjectOf({ state, sessionId: session.id })),
    ),
  );
  const projectIds = useMemo(() => browserPinProjectIds({ projectOf }), [projectOf]);
  const pinsOf = useAppStore(
    useShallow((state) => projectIds.map((id) => state.browserProjectPins[id] ?? NO_TABS)),
  );
  const namesOf = useAppStore(
    useShallow((state) => projectIds.map((id) => projectById(state.projects, id)?.name ?? '')),
  );

  const workspaceRow = useWorkspaceBrowserTabsRow();
  const workspace = useMemo(() => workspaceBrowserRowOf({ row: workspaceRow }), [workspaceRow]);
  useBrowserWorkspaceTabs({ isReload });

  return useMemo(
    () =>
      browserPageData({
        sessionId,
        sessions,
        projectOf,
        tabsOf,
        projectIds,
        pinsOf,
        namesOf,
        workspace,
      }),
    [sessions, projectOf, tabsOf, projectIds, pinsOf, namesOf, sessionId, workspace],
  );
};
