import { useCallback } from 'react';
import { brandedId } from '../../../../../../features/history/testing/brandedId';
import type { TerminalTab, TerminalTabId } from '../../../../../../shared/types/terminal';
import { useAppStore } from '../../../../../../store';
import { sessionTerminalOwner } from '../../../../../../store/slices/terminal/terminalOwner';
import { ActivityRunScene } from '../../ActivityRunScene';
import { SESSION_ID } from '../../activityRunSeed';
import { mockSceneIpc } from '../../mockSceneIpc';
import { shellPromptLines, terminalSnapshotAnswer } from '../../terminalSceneOutput';

type AnswerParams = {
  readonly command: string;
};

const SHELL_COUNT = 12;
const PAYMENTS = '~/code/harborline/payments-api';
const TITLES = ['pnpm dev', 'ledger-core', 'notify-relay', 'tests', 'migrations', 'shell'];

const shells: ReadonlyArray<TerminalTab> = Array.from({ length: SHELL_COUNT }, (_, index) => ({
  id: brandedId<TerminalTabId>({ value: `${SESSION_ID}::shells-${index + 1}` }),
  owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
  title: `${TITLES[index % TITLES.length] ?? 'shell'} ${index + 1}`,
  cwd: PAYMENTS,
  status: 'running',
  createdAt: 0,
}));

const shellsAnswerOf = ({ command }: AnswerParams): unknown => {
  if (command === 'terminal_snapshot') {
    return terminalSnapshotAnswer({ lines: shellPromptLines({ folder: 'payments-api' }) });
  }
  if (command === 'monitor_watched_ports') {
    return [];
  }
  return null;
};

const seedShells = (): void => {
  mockSceneIpc((command) => shellsAnswerOf({ command }));
  useAppStore.setState({
    loadSessionMounts: async () => [],
    terminalTabs: { [SESSION_ID]: shells },
  });
  const store = useAppStore.getState();
  const shown = shells[SHELL_COUNT - 1];
  if (shown === undefined) {
    return;
  }
  store.rememberTerminalScope({ sessionId: SESSION_ID, cwd: PAYMENTS });
  store.openDrawer({ kind: 'terminal', sessionId: SESSION_ID, payload: { terminalId: shown.id } });
};

export const ShellsScene = () => {
  const seed = useCallback(() => seedShells(), []);
  return <ActivityRunScene onSeeded={seed} isPageFollowed />;
};
