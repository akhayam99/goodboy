import type { BrowserTabFacts } from '../../../../../features/browser/types';
import { brandedId } from '../../../../../features/history/testing/brandedId';
import type { TerminalTab, TerminalTabId } from '../../../../../shared/types/terminal';
import { useAppStore } from '../../../../../store';
import type { BrowserTab } from '../../../../../store/slices/browser/types';
import { sessionTerminalOwner } from '../../../../../store/slices/terminal/terminalOwner';
import type { ProviderRunId, Session, SessionId } from '@goodboy/types';
import { SESSION, SESSION_ID } from '../activityRunSeed';
import { mockSceneIpc } from '../mockSceneIpc';
import { terminalSnapshotAnswer } from '../terminalSceneOutput';

const PAYMENTS = '~/code/harborline/payments-api';
const SHELL = brandedId<TerminalTabId>({ value: `${SESSION_ID}::hero-desk` });
const TAB_ID = 'hero-desk-checkout';
const LIVE_ID = 'hero-desk-live-checkout';
const TAB_URL = 'http://localhost:5173/checkout';
const TAB_TITLE = 'Checkout';

const DIM = '\u001b[2m';
const GREEN = '\u001b[32m';
const CYAN = '\u001b[36m';
const BOLD = '\u001b[1m';
const RESET = '\u001b[0m';

export const HERO_DESK_TERMINAL_LINES: ReadonlyArray<string> = [
  `${GREEN}%${RESET} pnpm dev`,
  '',
  `  ${BOLD}vite${RESET} ready in 312 ms`,
  `  ${DIM}Local:${RESET}   ${CYAN}http://localhost:5173/${RESET}`,
  '',
  `${DIM}10:04:12${RESET} POST /webhooks/processor ${GREEN}200${RESET} ${DIM}evt_7Qk2 credited once${RESET}`,
  `${DIM}10:04:12${RESET} POST /webhooks/processor ${GREEN}200${RESET} ${DIM}evt_7Qk2 already credited, skipped${RESET}`,
  `${DIM}10:04:31${RESET} GET  /checkout ${GREEN}200${RESET} ${DIM}18 ms${RESET}`,
  `${DIM}10:04:33${RESET} POST /api/orders ${GREEN}201${RESET} ${DIM}order 4821${RESET}`,
  `${DIM}10:05:02${RESET} ${GREEN}hmr update${RESET} /src/checkout/Summary.tsx`,
];

const shellTab: TerminalTab = {
  id: SHELL,
  owner: sessionTerminalOwner({ sessionId: SESSION_ID }),
  title: 'pnpm dev',
  cwd: PAYMENTS,
  status: 'running',
  createdAt: 0,
};

const tabRow: BrowserTab = {
  id: TAB_ID,
  sessionId: SESSION_ID,
  projectId: null,
  url: TAB_URL,
  title: TAB_TITLE,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};

const tabFacts: BrowserTabFacts = {
  id: LIVE_ID,
  sessionId: SESSION_ID,
  url: TAB_URL,
  title: TAB_TITLE,
  state: 'live',
  isShown: false,
  isPasskeyBlocked: false,
  hiddenSinceMs: null,
  openerId: null,
};

type SiblingParams = {
  readonly id: string;
  readonly goal: string;
  readonly isRunning: boolean;
};

const siblingOf = ({ id, goal, isRunning }: SiblingParams): Session => ({
  ...SESSION,
  id: brandedId<SessionId>({ value: id }),
  goal,
  workflowRuns: [],
  state: isRunning
    ? {
        kind: 'running',
        runId: brandedId<ProviderRunId>({ value: `${id}-run` }),
        startedAt: SESSION.updatedAt,
      }
    : { kind: 'idle', lastActivityAt: SESSION.updatedAt },
});

const SIBLINGS: ReadonlyArray<Session> = [
  siblingOf({
    id: 'hero-desk-payout-speed',
    goal: 'Speed up the payout export for large merchants',
    isRunning: true,
  }),
  siblingOf({
    id: 'hero-desk-rate-limit',
    goal: 'Per-tenant limits on the public API',
    isRunning: false,
  }),
  siblingOf({
    id: 'hero-desk-rounding',
    goal: 'Fix the rounding drift in the settlement export',
    isRunning: false,
  }),
  siblingOf({
    id: 'hero-desk-notice',
    goal: 'Draft the payout delay notice for the help center',
    isRunning: false,
  }),
];

type AnswerParams = {
  readonly command: string;
};

const answerOf = ({ command }: AnswerParams): unknown => {
  switch (command) {
    case 'terminal_snapshot':
      return terminalSnapshotAnswer({ lines: HERO_DESK_TERMINAL_LINES });
    case 'browser_tab_rows_list':
    case 'browser_workspace_tab_rows_list':
      return [tabRow];
    case 'browser_tab_list':
      return [tabFacts];
    case 'browser_tab_open':
    case 'browser_tab_show':
    case 'browser_tab_hide':
      return tabFacts;
    case 'browser_history_state':
      return { canGoBack: true, canGoForward: false };
    case 'monitor_watched_ports':
    case 'process_ledger_list':
      return [];
    default:
      return null;
  }
};

export const seedHeroDesk = (): void => {
  mockSceneIpc((command) => answerOf({ command }));
  useAppStore.setState((current) => ({
    sessions: [...current.sessions, ...SIBLINGS],
    selectedAgentId: { ...current.selectedAgentId, [SESSION_ID]: null },
    loadSessionMounts: async () => [],
    terminalTabs: { [SESSION_ID]: [shellTab] },
    browserSessionTabs: { [SESSION_ID]: [tabRow] },
    browserActiveTab: { [SESSION_ID]: TAB_ID },
    browserShownPin: { [SESSION_ID]: null },
    browserLiveTabs: { [SESSION_ID]: { [TAB_ID]: LIVE_ID } },
  }));
  const store = useAppStore.getState();
  store.rememberTerminalScope({ sessionId: SESSION_ID, cwd: PAYMENTS });
  store.openDrawer({ kind: 'terminal', sessionId: SESSION_ID, payload: { terminalId: SHELL } });
  store.openDrawer({ kind: 'browser', sessionId: SESSION_ID, payload: null });
  useAppStore.setState((state) => ({
    drawerGrid: { ...state.drawerGrid, bottom: { keys: ['terminal'] } },
  }));
};
