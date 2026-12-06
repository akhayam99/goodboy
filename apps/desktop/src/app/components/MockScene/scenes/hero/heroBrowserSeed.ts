import type { BrowserPickRead, BrowserTabFacts } from '../../../../../features/browser/types';
import { browserToolsDockPref } from '../../../../../features/browser/browserToolsDockPref';
import { useAppStore } from '../../../../../store';
import type { BrowserTab } from '../../../../../store/slices/browser/types';
import type { TerminalTab, TerminalTabId } from '../../../../../shared/types/terminal';
import { brandedId } from '../../../../../features/history/testing/brandedId';
import { gridWithLayout } from '../../../../../store/slices/drawer/dockTabs/gridWithLayout';
import { sessionTerminalOwner } from '../../../../../store/slices/terminal/terminalOwner';
import { DEV_SERVER_PORT, terminalSnapshotAnswer } from '../terminalSceneOutput';
import { SESSION_ID } from '../activityRunSeed';
import { mockSceneIpc } from '../mockSceneIpc';
import { heroIpc, seedHero, type IpcParams } from './heroSeed';

const BROWSER_SHARE = 0.78;
const BROWSER_WIDTH_PX = 640;
const CHECKOUT_TAB_ID = 'mock-hero-browser-checkout';
const TAX_TAB_ID = 'mock-hero-browser-tax';
const CHECKOUT_URL = 'http://localhost:5173/checkout';
const TAX_URL = 'https://docs.harborline.dev/tax';
const CHECKOUT_ORIGIN = 'http://localhost:5173';
const CHECKOUT_FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%23e8590c'/%3E%3Ccircle cx='8' cy='8' r='3' fill='white'/%3E%3C/svg%3E";

const SHELL_ID = brandedId<TerminalTabId>({ value: `${SESSION_ID}::dock` });
const CHECKOUT_FOLDER = '~/code/harborline/payments-api';

const SHELL_TAB: TerminalTab = {
  id: SHELL_ID,
  owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
  title: 'pnpm dev',
  cwd: CHECKOUT_FOLDER,
  status: 'running',
  createdAt: 0,
};

const SERVER_LINES: ReadonlyArray<string> = [
  '\u001b[32m%\u001b[0m pnpm dev',
  '  \u001b[1mvite\u001b[0m ready in 312 ms',
  `  Local:   http://localhost:${DEV_SERVER_PORT}/`,
];

const HMR_LINES: ReadonlyArray<string> = [
  '\u001b[2m15:51:08\u001b[0m \u001b[36m[vite]\u001b[0m hmr update /src/checkout/PayButton.tsx',
  '\u001b[2m15:51:42\u001b[0m \u001b[36m[vite]\u001b[0m hmr update /src/checkout/OrderSummary.tsx',
  '\u001b[2m15:52:17\u001b[0m \u001b[36m[vite]\u001b[0m hmr update /src/checkout/Total.tsx',
];

const PICK_READ: BrowserPickRead = {
  doc: 'mockload',
  isHeard: true,
  isOn: true,
  isLeft: false,
  round: 2,
  scale: 2,
  picks: [
    {
      tag: 'button',
      label: 'button.pay',
      selector: '#root > main > button.pay',
      text: 'Pay $85.00',
      html: '<button class="pay">Pay $85.00</button>',
      isHtmlCut: false,
      styles: [{ name: 'display', value: 'inline-flex' }],
      component: 'PayButton',
      source: { path: '/src/checkout/PayButton.tsx', line: 42 },
      isSourceSettled: true,
      rect: { x: 312, y: 388, width: 101, height: 34 },
      url: CHECKOUT_URL,
    },
  ],
};

type RowParams = {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly position: number;
};

const rowOf = ({ id, url, title, position }: RowParams): BrowserTab => ({
  id,
  url,
  title,
  sessionId: SESSION_ID,
  projectId: null,
  position,
  createdAt: 1,
  updatedAt: 1,
});

const TABS: ReadonlyArray<BrowserTab> = [
  rowOf({ id: CHECKOUT_TAB_ID, url: CHECKOUT_URL, title: 'Checkout', position: 0 }),
  rowOf({ id: TAX_TAB_ID, url: TAX_URL, title: 'Tax rates', position: 1 }),
];

type FactsParams = {
  readonly tab: BrowserTab;
};

const factsOf = ({ tab }: FactsParams): BrowserTabFacts => ({
  id: `mock-live-${tab.id}`,
  sessionId: SESSION_ID,
  url: tab.url,
  title: tab.title,
  state: tab.id === TAX_TAB_ID ? 'asleep' : 'live',
  isShown: false,
  hiddenSinceMs: null,
  openerId: null,
  isPasskeyBlocked: false,
});

const LIVE = TABS.map((tab) => factsOf({ tab }));

type OwnerParams = {
  readonly payload: unknown;
};

const isProjectOwner = ({ payload }: OwnerParams): boolean => {
  const args: unknown =
    typeof payload === 'object' && payload !== null ? Reflect.get(payload, 'args') : null;
  const owner: unknown =
    typeof args === 'object' && args !== null ? Reflect.get(args, 'owner') : null;
  return typeof owner === 'object' && owner !== null && Reflect.get(owner, 'kind') === 'project';
};

const browserIpc = ({ command, payload }: IpcParams): unknown => {
  switch (command) {
    case 'browser_tab_rows_list':
      return isProjectOwner({ payload }) ? [] : TABS;
    case 'browser_workspace_tab_rows_list':
      return TABS;
    case 'browser_tab_list':
      return LIVE;
    case 'browser_history_state':
      return { canGoBack: true, canGoForward: false };
    case 'browser_favicon':
      return { origin: CHECKOUT_ORIGIN, src: CHECKOUT_FAVICON };
    case 'browser_pick':
      return PICK_READ;
    case 'browser_console_read':
      return { doc: null, entries: [], watermark: 0, isHeard: false };
    case 'monitor_snapshot':
      return { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true };
    case 'process_ledger_list':
    case 'monitor_watched_ports':
    case 'browser_site_data_list':
      return [];
    case 'browser_visits_list':
      return [];
    case 'browser_profile_isolation':
      return 'perWorkspace';
    case 'browser_tab_show':
    case 'browser_tab_hide':
      return LIVE[0];
    case 'terminal_snapshot':
      return terminalSnapshotAnswer({ lines: [...SERVER_LINES, ...HMR_LINES] });
    case 'browser_tab_stop':
      return null;
    default:
      return heroIpc({ command, payload });
  }
};

export const seedHeroBrowser = (): void => {
  seedHero({ hasAskRow: true });
  mockSceneIpc((command, payload) => browserIpc({ command, payload }));
  browserToolsDockPref.write({
    surface: 'pane',
    place: { side: 'bottom', height: 210, width: 360 },
  });
  useAppStore.setState({
    browserSessionTabs: { [SESSION_ID]: TABS },
    browserActiveTab: { [SESSION_ID]: CHECKOUT_TAB_ID },
    browserShownPin: { [SESSION_ID]: null },
    browserDevicePresets: {},
    browserLiveTabs: {
      [SESSION_ID]: Object.fromEntries(TABS.map((tab) => [tab.id, `mock-live-${tab.id}`])),
    },
    browserLoads: {},
    terminalTabs: { [SESSION_ID]: [SHELL_TAB] },
    drawer: null,
  });
  useAppStore.getState().rememberTerminalScope({ sessionId: SESSION_ID, cwd: CHECKOUT_FOLDER });
  useAppStore.getState().openDrawer({
    kind: 'terminal',
    sessionId: SESSION_ID,
    payload: { terminalId: SHELL_ID },
  });
  useAppStore.getState().openDrawer({ kind: 'browser', sessionId: SESSION_ID, payload: null });
  useAppStore.setState((state) => ({
    drawerGrid: gridWithLayout({
      grid: state.drawerGrid,
      layout: { columns: [['browser', 'terminal']], groups: {} },
      active: null,
    }),
  }));
  useAppStore.getState().resizeDockRow({ kinds: ['browser', 'terminal'], share: BROWSER_SHARE });
  useAppStore.setState((state) => ({
    drawerGrid: {
      ...state.drawerGrid,
      widths: { ...state.drawerGrid.widths, browser: BROWSER_WIDTH_PX },
    },
  }));
};
