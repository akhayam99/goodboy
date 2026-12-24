import type { AppStore } from '../../../../store/store';
import { frontTerminalOf } from '../../../terminal/frontTerminalOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const terminalTabEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const frontId = frontTerminalOf({ state, workspaceId: state.currentWorkspaceId })?.tab.id ?? null;
  return Object.values(state.terminalTabs)
    .flat()
    .map((tab): IndexEntry => ({
      value: tab.id,
      label: state.terminalNames[tab.id] ?? tab.title,
      secondary: tab.cwd === null ? [] : [tab.cwd.split('/').at(-1) ?? ''],
      detail: tab.cwd,
      sessionId: tab.owner.kind === 'session' ? tab.owner.sessionId : null,
      projectId: tab.projectId ?? null,
      activityAt: tab.createdAt,
      isLive: tab.status !== 'exited',
      isCurrent: tab.id === frontId,
    }));
};
