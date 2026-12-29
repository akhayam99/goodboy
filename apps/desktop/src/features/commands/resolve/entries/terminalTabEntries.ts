import type { AppStore } from '../../../../store/store';
import { frontTerminalOf } from '../../../terminal/frontTerminalOf';
import { terminalFacts } from '../../../terminal/terminalFacts';
import { terminalWaitOf } from '../../../terminal/terminalWaitOf';
import type { IndexEntry } from '../indexEntry';
import { baseNameOf } from '../../../../shared/utils/nativePath/baseNameOf';

type Params = {
  readonly state: AppStore;
};

const WAITING_WORDS = ['waiting', 'waits', 'asking', 'asks', 'aspetta', 'attesa', 'chiede'];
const WAITING_STATES = new Set(['waiting', 'secret']);

export const terminalTabEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const frontId = frontTerminalOf({ state, workspaceId: state.currentWorkspaceId })?.tab.id ?? null;
  return Object.values(state.terminalTabs)
    .flat()
    .map((tab): IndexEntry => {
      const wait = terminalWaitOf({ tab, fact: terminalFacts.of({ terminalId: tab.id }) });
      const folder = tab.cwd === null ? [] : [baseNameOf({ path: tab.cwd })];
      return {
        value: tab.id,
        label: state.terminalNames[tab.id] ?? tab.title,
        secondary: WAITING_STATES.has(wait.state) ? [...folder, ...WAITING_WORDS] : folder,
        detail: tab.cwd,
        sessionId: tab.owner.kind === 'session' ? tab.owner.sessionId : null,
        projectId: tab.projectId ?? null,
        activityAt: tab.createdAt,
        isLive: tab.status !== 'exited',
        isCurrent: tab.id === frontId,
      };
    });
};
