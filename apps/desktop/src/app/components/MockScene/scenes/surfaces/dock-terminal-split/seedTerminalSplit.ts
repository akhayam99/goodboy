import { brandedId } from '../../../../../../features/history/testing/brandedId';
import type { TerminalTab, TerminalTabId } from '../../../../../../shared/types/terminal';
import { useAppStore } from '../../../../../../store';
import { EMPTY_DRAWER_GRID } from '../../../../../../store/slices/drawer/state';
import { sessionTerminalOwner } from '../../../../../../store/slices/terminal/terminalOwner';
import { SESSION_ID } from '../../activityRunSeed';
import { mockSceneIpc } from '../../mockSceneIpc';
import { shellPromptLines, terminalSnapshotAnswer } from '../../terminalSceneOutput';

type AnswerParams = {
  readonly command: string;
};

type SeedParams = {
  readonly isSplit: boolean;
};

const PAYMENTS = '~/code/harborline/payments-api';
const TITLES = ['pnpm dev', 'tests', 'notify-relay', 'migrations'];

const shells: ReadonlyArray<TerminalTab> = TITLES.map((title, index) => ({
  id: brandedId<TerminalTabId>({ value: `${SESSION_ID}::split-${index + 1}` }),
  owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
  title,
  cwd: PAYMENTS,
  status: 'running',
  createdAt: 0,
}));

const answerOf = ({ command }: AnswerParams): unknown => {
  if (command === 'terminal_snapshot') {
    return terminalSnapshotAnswer({ lines: shellPromptLines({ folder: 'payments-api' }) });
  }
  if (command === 'monitor_watched_ports') {
    return [];
  }
  return null;
};

export const seedTerminalSplit = ({ isSplit }: SeedParams): void => {
  mockSceneIpc((command) => answerOf({ command }));
  useAppStore.setState({
    loadSessionMounts: async () => [],
    terminalTabs: { [SESSION_ID]: shells },
  });
  const store = useAppStore.getState();
  const [first, second, third, fourth] = shells;
  if (first === undefined || second === undefined || third === undefined || fourth === undefined) {
    return;
  }
  store.rememberTerminalScope({ sessionId: SESSION_ID, cwd: PAYMENTS });
  store.openDrawer({ kind: 'terminal', sessionId: SESSION_ID, payload: { terminalId: first.id } });
  if (!isSplit) {
    return;
  }
  const grid = useAppStore.getState().drawerGrid ?? EMPTY_DRAWER_GRID;
  useAppStore.setState({
    drawerGrid: {
      ...grid,
      terminals: {
        terminal: { shells: [first.id, second.id, third.id], side: null },
        'terminal:2': { shells: [fourth.id], side: 'right' },
      },
    },
  });
};
