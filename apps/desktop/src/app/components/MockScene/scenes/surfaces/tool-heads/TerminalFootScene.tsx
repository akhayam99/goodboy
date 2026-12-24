import { useEffect, useState } from 'react';
import { DockCellContext } from '@goodboy/ui';
import type { MountId } from '@goodboy/types';
import { brandedId } from '../../../../../../features/history/testing/brandedId';
import { TerminalDrawer } from '../../../../../../features/terminal/components/TerminalDrawer';
import { applyDocumentTheme } from '../../../../../../shared/lib/theme';
import type { TerminalTabId } from '../../../../../../shared/types/terminal';
import { useAppStore } from '../../../../../../store';
import { sessionTerminalOwner } from '../../../../../../store/slices/terminal/terminalOwner';
import { SESSION_ID } from '../../activityRunSeed';
import { seedBrowserPane } from '../browser/browserPaneSeed';

const TERMINAL_ID = brandedId<TerminalTabId>({ value: `${SESSION_ID}::t1` });
const PAYMENTS_MOUNT_ID = brandedId<MountId>({ value: 'mock-run-mount-payments' });
const WORKTREE = '~/code/harborline/payments-api/.goodboy/worktrees/gb-7k2q9x';
const LONG_BRANCH = 'hl/retry-webhook-deliveries-that-failed-while-the-relay-was-down';
const PANES = [
  { cellKey: 'terminal', width: 320 },
  { cellKey: 'terminal:2', width: 420 },
  { cellKey: 'terminal:3', width: 800 },
] as const;
const PANE_CLASS =
  'flex min-h-0 flex-1 flex-col overflow-hidden rounded-frame border border-frame-edge bg-panel-surface';

const noop = () => undefined;

const seedTerminalFoot = (): void => {
  seedBrowserPane({ state: 'pane' });
  const { sessionProjectMounts } = useAppStore.getState();
  useAppStore.setState({
    loadSessionMounts: async () => [],
    sessionProjectMounts: {
      ...sessionProjectMounts,
      [SESSION_ID]: (sessionProjectMounts[SESSION_ID] ?? []).map((mount) =>
        mount.mountId === PAYMENTS_MOUNT_ID ? { ...mount, branch: LONG_BRANCH } : mount,
      ),
    },
    terminalTabs: {
      [SESSION_ID]: [
        {
          id: TERMINAL_ID,
          owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
          title: 'shell',
          cwd: WORKTREE,
          mountId: PAYMENTS_MOUNT_ID,
          status: 'running',
          createdAt: 0,
        },
      ],
    },
    activeTerminalTab: { [SESSION_ID]: TERMINAL_ID },
    terminalWorktreeActive: { [`${SESSION_ID}#m:${PAYMENTS_MOUNT_ID}`]: TERMINAL_ID },
  });
};

type Props = {
  readonly theme: 'light' | 'dark';
};

export const TerminalFootScene = ({ theme }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    applyDocumentTheme({ theme });
    seedTerminalFoot();
    setIsReady(true);
  }, [theme]);

  if (!isReady) {
    return null;
  }
  return (
    <main
      data-shot
      className="flex h-screen flex-col gap-default bg-background p-default text-foreground"
    >
      {PANES.map(({ cellKey, width }) => (
        <div key={cellKey} data-foot-pane={width} className={PANE_CLASS} style={{ width }}>
          <DockCellContext.Provider value={cellKey}>
            <TerminalDrawer sessionId={SESSION_ID} terminalId={TERMINAL_ID} onClose={noop} />
          </DockCellContext.Provider>
        </div>
      ))}
    </main>
  );
};
