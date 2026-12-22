import { useCallback } from 'react';
import type { WatchedPort } from '@goodboy/core/monitoring';
import { PORTS_LEDGER, PORTS_SNAPSHOT } from '../u25/portsSeed';
import type { TerminalTab, TerminalTabId } from '../../../../../shared/types/terminal';
import { brandedId } from '../../../../../features/history/testing/brandedId';
import { dockWorkspaceOf } from '../../../../../store/slices/drawer/dockGridMemory/dockWorkspaceOf';
import { dockGridOwner } from '../../../../../store/slices/drawer/dockGridWrites';
import { useAppStore } from '../../../../../store';
import { sessionTerminalOwner } from '../../../../../store/slices/terminal/terminalOwner';
import { ActivityRunScene } from '../ActivityRunScene';
import { SESSION_ID } from '../activityRunSeed';
import { mockSceneIpc } from '../mockSceneIpc';
import { shellPromptLines, terminalSnapshotAnswer } from '../terminalSceneOutput';
import { gridWithLayout } from '../../../../../store/slices/drawer/dockTabs/gridWithLayout';

export type DockPanelsShape =
  'pair' | 'stack' | 'three' | 'under' | 'merged' | 'pin' | 'maximized' | 'foot' | 'footLast';

const PAYMENTS = '~/code/harborline/payments-api';

const PAYMENTS_PORTS: ReadonlyArray<WatchedPort> = [
  { port: 5005, label: 'web', source: 'env', relDir: '' },
  { port: 5173, label: 'dev server', source: 'vite', relDir: '' },
];
const SHELL = brandedId<TerminalTabId>({ value: `${SESSION_ID}::dock` });

const shellTab: TerminalTab = {
  id: SHELL,
  owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
  title: 'shell',
  cwd: PAYMENTS,
  status: 'running',
  createdAt: 0,
};

const EMPTY_BROWSER_LISTS: ReadonlyArray<string> = [
  'browser_tab_list',
  'browser_tab_rows_list',
  'browser_workspace_tab_rows_list',
  'browser_visits_list',
  'browser_tab_trail',
];

const LONG_LINES: ReadonlyArray<string> = [
  '\u001b[32m%\u001b[0m pnpm --filter payments-api test -- --reporter verbose --coverage --run src/ledger-core/settlement/reconcileHarborlineInvoices.test.ts',
  'PASS  src/ledger-core/settlement/reconcileHarborlineInvoices.test.ts  matches every Northwind invoice line to one settlement row and keeps the Acme credit notes apart',
  'PASS  src/notify-relay/deliveryWindowOf.test.ts  holds a Cascadia digest until the quiet hours of the receiving workspace have ended and then sends it once',
  ...shellPromptLines({ folder: 'payments-api' }),
];

type AnswerParams = {
  readonly command: string;
  readonly shape: DockPanelsShape;
};

const sceneAnswer = ({ command, shape }: AnswerParams): unknown => {
  if (command === 'terminal_snapshot') {
    return terminalSnapshotAnswer({
      lines: shape === 'pin' ? LONG_LINES : shellPromptLines({ folder: 'payments-api' }),
    });
  }
  if (command === 'monitor_snapshot') {
    return PORTS_SNAPSHOT;
  }
  if (command === 'process_ledger_list') {
    return PORTS_LEDGER;
  }
  if (command === 'monitor_watched_ports') {
    return PAYMENTS_PORTS;
  }
  if (EMPTY_BROWSER_LISTS.includes(command)) {
    return [];
  }
  return null;
};

type SeedParams = {
  readonly shape: DockPanelsShape;
};

const seedDock = ({ shape }: SeedParams): void => {
  mockSceneIpc((command) => sceneAnswer({ command, shape }));
  useAppStore.setState({
    loadSessionMounts: async () => [],
    terminalTabs: { [SESSION_ID]: [shellTab] },
  });
  const store = useAppStore.getState();
  dockGridOwner.take({ workspaceId: dockWorkspaceOf({ state: store }) });
  store.rememberTerminalScope({ sessionId: SESSION_ID, cwd: PAYMENTS });
  store.openDrawer({ kind: 'terminal', sessionId: SESSION_ID, payload: { terminalId: SHELL } });
  store.openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
  if (shape === 'three' || shape === 'pin') {
    store.openDrawer({ kind: 'browser', sessionId: null, payload: null });
    return;
  }
  if (shape === 'merged') {
    store.openDrawer({ kind: 'browser', sessionId: null, payload: null });
    useAppStore.setState((state) => ({
      drawerGrid: gridWithLayout({
        grid: state.drawerGrid,
        layout: {
          columns: [['terminal'], ['monitoring']],
          groups: { monitoring: ['monitoring', 'browser'] },
        },
        active: 'monitoring',
      }),
    }));
    return;
  }
  if (shape === 'under') {
    useAppStore.setState((state) => ({
      drawerGrid: gridWithLayout({
        grid: state.drawerGrid,
        layout: { columns: [['monitoring']], groups: {}, bottom: ['terminal'] },
        active: null,
      }),
    }));
    useAppStore.setState((state) => ({
      drawerGrid: { ...state.drawerGrid, widths: { ...state.drawerGrid.widths, monitoring: 380 } },
    }));
    return;
  }
  if (shape === 'foot') {
    useAppStore.setState((state) => ({
      drawerGrid: gridWithLayout({
        grid: state.drawerGrid,
        layout: { columns: [['terminal']], groups: {}, bottom: ['monitoring'] },
        active: null,
      }),
    }));
    return;
  }
  if (shape === 'footLast') {
    useAppStore.setState((state) => ({
      drawerGrid: gridWithLayout({
        grid: state.drawerGrid,
        layout: { columns: [], groups: {}, bottom: ['monitoring'] },
        active: null,
      }),
    }));
    return;
  }
  if (shape === 'maximized') {
    store.maximizeDock({ kind: 'terminal' });
    return;
  }
  if (shape === 'stack') {
    useAppStore.setState((state) => ({
      drawerGrid: gridWithLayout({
        grid: state.drawerGrid,
        layout: { columns: [['terminal', 'monitoring']], groups: {} },
        active: null,
      }),
    }));
  }
};

type Props = {
  readonly shape: DockPanelsShape;
};

export const DockPanelsScene = ({ shape }: Props) => {
  const seed = useCallback(() => seedDock({ shape }), [shape]);
  return <ActivityRunScene onSeeded={seed} isPageFollowed />;
};
