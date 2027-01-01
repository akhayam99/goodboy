// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { listen, type EventCallback } from '@tauri-apps/api/event';
import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { nextAgentId, nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryAgent,
  buildStorySession,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { READ_ONLY_FACTS } from '../../../../__tests__/helpers/lendFixtures';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLendEvent, TabLend } from '../../../../store/slices/browser-lend/types';
import { aDelegation, aView, FIXTURE_ROOT } from '../../../auto/testing/autoViewFixtures';
import { ToastProvider } from '../../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import type { BrowserConsoleRead, BrowserTabFacts } from '../../types';
import { BrowserPane } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const WORKSPACE_ID = nextWorkspaceId();
const HOST_ID = nextSessionId();
const OWNER_ID = nextSessionId();
const LEAD = nextAgentId();
const LEND_EVENT = 'browser://tab-lend';
const SITE = 'http://localhost:5173';
const ACT_AT = new Date(2026, 11, 24, 14, 2).getTime();
const SIGN_IN_BANNER = 'Sign in here once, or open the page in your browser.';

type RowParams = {
  readonly id: string;
  readonly sessionId: typeof HOST_ID;
  readonly url: string;
  readonly title: string;
};

type FactsParams = {
  readonly tab: BrowserTab;
  readonly isPasskeyBlocked?: boolean;
};

type LendArgs = {
  readonly args: { readonly tabId: string; readonly sessionId: SessionId };
};

type EventParams = {
  readonly event: Partial<BrowserLendEvent>;
};

type WorkerParams = {
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly state: AutoDelegation['state'];
};

let store: StoryStore;
let handlers: Map<string, Array<EventCallback<unknown>>>;
let live: ReadonlyArray<BrowserTabFacts>;
let lends: ReadonlyArray<TabLend>;
let consoleRead: BrowserConsoleRead;
let takeBackRefusal: string | null;

const rowOf = ({ id, sessionId, url, title }: RowParams): BrowserTab => ({
  id,
  sessionId,
  projectId: null,
  url,
  title,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const factsOf = ({ tab, isPasskeyBlocked = false }: FactsParams): BrowserTabFacts => ({
  id: `live-${tab.id}`,
  sessionId: tab.sessionId ?? HOST_ID,
  url: tab.url,
  title: tab.title,
  state: 'live',
  isShown: false,
  hiddenSinceMs: null,
  openerId: null,
  isPasskeyBlocked,
});

const CHECKOUT = rowOf({
  id: 'checkout',
  sessionId: HOST_ID,
  url: `${SITE}/checkout`,
  title: 'Checkout',
});
const REPORT = rowOf({
  id: 'report',
  sessionId: HOST_ID,
  url: 'file:///work/report.html',
  title: 'Report',
});
const PAYOUTS = rowOf({
  id: 'payouts',
  sessionId: OWNER_ID,
  url: `${SITE}/payouts`,
  title: 'Payouts',
});

const lendOf = ({
  tabId,
  sessionId,
}: {
  readonly tabId: string;
  readonly sessionId: SessionId;
}): TabLend => ({
  tabId,
  sessionId,
  origin: SITE,
  lentAt: 1,
  lastRead: null,
  ...READ_ONLY_FACTS,
  canAct: true,
});

const HOST_LEND = lendOf({ tabId: 'live-checkout', sessionId: HOST_ID });
const OWNER_LEND = lendOf({ tabId: 'live-payouts', sessionId: OWNER_ID });

const callsOf = ({ command }: { readonly command: string }) =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === command)
    .map(([, payload]) => payload);

const emit = ({ event }: EventParams) => {
  act(() => {
    (handlers.get(LEND_EVENT) ?? []).forEach((handler) =>
      handler({
        event: LEND_EVENT,
        id: 1,
        payload: { ...HOST_LEND, state: 'lent', endReason: null, ...event },
      }),
    );
  });
};

const seedWorker = ({ sessionId, tabId, state }: WorkerParams) => {
  const earlier = aDelegation({ key: 'reader', role: 'scout', state: 'settled' });
  const scout = aDelegation({ key: 'browser', role: 'scout', state });
  store.setState((current) => ({
    sessionPhaseRuns: {
      ...current.sessionPhaseRuns,
      [sessionId]: [
        ...(current.sessionPhaseRuns[sessionId] ?? []),
        ...[earlier, scout].map((delegation) =>
          buildStoryAgent({
            id: delegation.childAgentId,
            sessionId,
            name: 'Scout',
            kind: 'scout',
            parentAgentId: FIXTURE_ROOT,
          }),
        ),
      ],
    },
    autoTreeViews: {
      [sessionId]: [
        aView({
          phase: 'waiting',
          delegations: [
            earlier,
            {
              ...scout,
              createdAt: earlier.createdAt + 1,
              request: { ...scout.request, browser: { url: `${SITE}/`, site: SITE, tabId } },
            },
          ],
        }),
      ],
    },
  }));
};

const showTab = ({ tab }: { readonly tab: BrowserTab }) =>
  store.setState({ browserActiveTab: { [HOST_ID]: tab.id, [OWNER_ID]: PAYOUTS.id } });

const renderPane = async (): Promise<void> => {
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <BrowserPane sessionId={HOST_ID} onClose={() => undefined} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await screen.findByRole('navigation', { name: 'Browser tabs' });
};

const lineOf = async (): Promise<HTMLElement> => {
  await waitFor(() => expect(document.querySelector('[data-browser-lend]')).not.toBeNull());
  const line = document.querySelector('[data-browser-lend]');
  if (!(line instanceof HTMLElement)) {
    throw new Error('The lend line is missing.');
  }
  return line;
};

const lineTextOf = async () => within(await lineOf()).getByRole('status').textContent;

const takeBackFromLine = async () => {
  const line = await lineOf();
  await act(async () => {
    fireEvent.click(within(line).getByRole('button', { name: 'Take back' }));
  });
};

const visitPayouts = () =>
  store.setState({
    browserVisitedTab: {
      [HOST_ID]: {
        ownerSessionId: OWNER_ID,
        tabId: PAYOUTS.id,
        ownerTitle: 'Fix notify-relay',
        end: null,
      },
    },
  });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  handlers = new Map();
  lends = [];
  takeBackRefusal = null;
  consoleRead = { doc: null, entries: [], watermark: 0, isHeard: false };
  localStorage.clear();
  installFakeResizeObserver();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  vi.mocked(listen).mockImplementation(async (event, handler) => {
    handlers.set(event, [...(handlers.get(event) ?? []), handler]);
    return () => {
      handlers.set(
        event,
        (handlers.get(event) ?? []).filter((candidate) => candidate !== handler),
      );
    };
  });
  await resetStoryStore();
  live = [CHECKOUT, REPORT, PAYOUTS].map((tab) => factsOf({ tab }));
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [
      buildStorySession({ id: HOST_ID, workspaceId: WORKSPACE_ID, goal: 'Ship ledger-core' }),
      buildStorySession({ id: OWNER_ID, workspaceId: WORKSPACE_ID, goal: 'Fix notify-relay' }),
    ],
    currentSessionId: HOST_ID,
    sessionPhaseRuns: {
      [HOST_ID]: [buildStoryAgent({ id: LEAD, sessionId: HOST_ID, name: 'Lead', kind: 'auto' })],
    },
    selectedAgentId: { [HOST_ID]: LEAD },
    browserSessionTabs: { [HOST_ID]: [CHECKOUT, REPORT], [OWNER_ID]: [PAYOUTS] },
    browserShownPin: { [HOST_ID]: null, [OWNER_ID]: null },
    browserLiveTabs: {
      [HOST_ID]: { checkout: 'live-checkout', report: 'live-report' },
      [OWNER_ID]: { payouts: 'live-payouts' },
    },
  });
  showTab({ tab: CHECKOUT });
  store.getState().openDrawer({ kind: 'browser', sessionId: HOST_ID, payload: null });
  stubStoryInvoke({
    browser_tab_rows_list: ({
      args,
    }: {
      readonly args: { readonly owner: { readonly sessionId: string } };
    }) => (args.owner.sessionId === OWNER_ID ? [PAYOUTS] : [CHECKOUT, REPORT]),
    browser_workspace_tab_rows_list: [CHECKOUT, REPORT, PAYOUTS],
    browser_tab_list: () => live,
    browser_tab_place: null,
    browser_tab_show: ({ args }: { readonly args: { readonly tabId: string } }) =>
      live.find((facts) => facts.id === args.tabId),
    browser_tab_hide: ({ args }: { readonly args: { readonly tabId: string } }) =>
      live.find((facts) => facts.id === args.tabId),
    browser_history_state: null,
    browser_favicon: null,
    browser_visits_list: [],
    browser_console_read: () => consoleRead,
    query_bridge_serving: true,
    browser_tab_lends: ({ args }: LendArgs) =>
      lends.filter((lend) => lend.sessionId === args.sessionId),
    browser_tab_take_back: () => {
      if (takeBackRefusal !== null) {
        throw { kind: 'refused', message: takeBackRefusal };
      }
      return null;
    },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the menus of a tab', () => {
  it.each([
    ['plain', []],
    ['lent', [HOST_LEND]],
  ])('hold no row about the Lead on a %s tab', async (_kind, held) => {
    lends = held;
    await renderPane();
    if (held.length > 0) {
      await lineOf();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
    const page = await screen.findByRole('menu', { name: 'Page menu' });
    expect(within(page).queryByRole('menuitem', { name: /Lead/ })).toBeNull();
    fireEvent.keyDown(page, { key: 'Escape' });

    const strip = screen.getByRole('navigation', { name: 'Browser tabs' });
    fireEvent.contextMenu(within(strip).getByText('Checkout'));
    await screen.findByRole('menuitem', { name: /Close tab/ });
    expect(screen.queryByRole('menuitem', { name: /Lead/ })).toBeNull();
  });
});

describe('the lend line', () => {
  it('names the agent as the chat row does, with its last act', async () => {
    lends = [HOST_LEND];
    seedWorker({ sessionId: HOST_ID, tabId: 'live-checkout', state: 'running' });
    await renderPane();
    expect(await lineTextOf()).toBe('Scout 2 is working');

    emit({
      event: { lastAct: { at: ACT_AT, kind: 'choose', label: 'Date range', text: 'Last 7 days' } },
    });

    expect(await lineTextOf()).toBe('Scout 2 is working · Picked Last 7 days in Date range');
    expect(within(await lineOf()).getAllByRole('button')).toHaveLength(1);
  });

  it('says the agent starts by itself while the start waits for the sign in', async () => {
    lends = [{ ...HOST_LEND, isReady: false, isAway: true, isAtSignIn: true }];
    seedWorker({ sessionId: HOST_ID, tabId: 'live-checkout', state: 'awaiting_confirm' });
    store.setState({
      browserStarts: {
        [HOST_ID]: {
          delegationId: 'delegation-browser',
          url: `${SITE}/`,
          site: SITE,
          by: 'hand',
          isCovered: false,
          step: 'waiting',
          tabId: 'live-checkout',
          generation: HOST_LEND.generation,
          error: null,
        },
      },
    });

    await renderPane();

    expect(await lineTextOf()).toBe(
      'Your turn: sign in or open another page. Scout 2 starts by itself.',
    );
  });

  it('is the one line under the address: no sign in banner and no visit line with it', async () => {
    consoleRead = {
      doc: 'load-1',
      watermark: 1,
      isHeard: true,
      entries: [
        {
          seq: 1,
          kind: 'console',
          level: 'error',
          text: 'unauthenticated',
          source: null,
          method: null,
          status: null,
          network: null,
          error: null,
        },
      ],
    };
    await renderPane();
    await screen.findByText(SIGN_IN_BANNER);

    emit({ event: { isAtSignIn: true } });

    expect(await lineTextOf()).toBe('Your turn: sign in or open another page');
    expect(screen.queryByText(SIGN_IN_BANNER)).toBeNull();
    cleanup();

    lends = [OWNER_LEND];
    visitPayouts();
    await renderPane();
    await lineOf();
    expect(document.querySelector('[data-browser-visit]')).toBeNull();
  });

  it('leaves its place to the passkey bar of a sign in page', async () => {
    live = [factsOf({ tab: CHECKOUT, isPasskeyBlocked: true }), factsOf({ tab: REPORT })];
    lends = [{ ...HOST_LEND, isAtSignIn: true }];
    await renderPane();

    await screen.findByText(
      "This passkey request can't be answered here. Sign in another way on this page.",
    );

    await waitFor(() => expect(store.getState().browserLends[HOST_ID]).toBeDefined());
    expect(document.querySelector('[data-browser-lend]')).toBeNull();
  });

  it('offers no passkey on a lent tab and offers it once the tab is back', async () => {
    live = [
      {
        ...factsOf({ tab: CHECKOUT }),
        passkeyOffer: { site: 'harborline.dev', url: 'https://id.harborline.dev/passkeys' },
      },
      factsOf({ tab: REPORT }),
    ];
    lends = [HOST_LEND];
    await renderPane();
    await lineOf();
    expect(screen.queryByText('Use Touch ID here next time.')).toBeNull();

    emit({ event: { state: 'ended', endReason: 'taken' } });

    await screen.findByText('Use Touch ID here next time.');
  });

  it('keeps an ask over the passkey bar, because only the line answers it', async () => {
    live = [factsOf({ tab: CHECKOUT, isPasskeyBlocked: true }), factsOf({ tab: REPORT })];
    lends = [
      {
        ...HOST_LEND,
        ask: {
          id: 'ask-1',
          kind: 'click',
          label: 'Save report',
          text: null,
          askedAt: ACT_AT,
          also: null,
          to: null,
          fields: [],
          moreFields: 0,
          isReplacing: false,
          because: null,
        },
      },
    ];
    await renderPane();

    expect(await lineTextOf()).toBe('Your turn: let the Scout press "Save report"?');
    expect(
      screen.queryByText(
        "This passkey request can't be answered here. Sign in another way on this page.",
      ),
    ).toBeNull();
  });

  it('takes the tab back: no line, no mark, no toast', async () => {
    lends = [HOST_LEND];
    await renderPane();

    await takeBackFromLine();
    emit({ event: { state: 'ended', endReason: 'taken' } });

    await waitFor(() => expect(document.querySelector('[data-browser-lend]')).toBeNull());
    expect(callsOf({ command: 'browser_tab_take_back' })).toEqual([
      { args: { tabId: 'live-checkout', isByHand: true } },
    ]);
    expect(document.querySelector('[data-browser-lent]')).toBeNull();
    expect(document.querySelector('[data-toast-card], [data-toast]')).toBeNull();
    expect(screen.queryByText(/You have this tab/)).toBeNull();
  });

  it.each(['closed', 'session', 'window'] as const)(
    'goes with a lend that ends with its %s',
    async (endReason) => {
      lends = [HOST_LEND];
      await renderPane();
      await lineOf();

      emit({ event: { state: 'ended', endReason } });

      await waitFor(() => expect(document.querySelector('[data-browser-lend]')).toBeNull());
      expect(store.getState().browserLends).toEqual({});
    },
  );

  it('keeps the line and shows the reason when a take back is refused', async () => {
    lends = [HOST_LEND];
    takeBackRefusal = 'tab-gone';
    await renderPane();

    await takeBackFromLine();

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'This tab closed. Open the page again.',
    );
    await lineOf();
  });
});

describe('the dot of a lent tab', () => {
  it('says whose turn it is while another tab shows', async () => {
    lends = [HOST_LEND];
    seedWorker({ sessionId: HOST_ID, tabId: 'live-checkout', state: 'running' });
    showTab({ tab: REPORT });
    await renderPane();

    const chip = await screen.findByRole('button', { name: 'Checkout, Scout 2 is working' });
    expect(chip.querySelector('[data-browser-lent]')).not.toBeNull();
    expect(document.querySelector('[data-browser-lend]')).toBeNull();

    emit({ event: { isAtSignIn: true } });

    await screen.findByRole('button', {
      name: 'Checkout, Your turn: sign in or open another page',
    });
  });
});

describe('a lent tab shown in a visit', () => {
  it('takes the tab back for the session that owns it', async () => {
    lends = [OWNER_LEND];
    seedWorker({ sessionId: OWNER_ID, tabId: 'live-payouts', state: 'running' });
    visitPayouts();
    await renderPane();
    expect(await lineTextOf()).toBe('Scout 2 is working');

    await takeBackFromLine();

    expect(callsOf({ command: 'browser_tab_take_back' })).toEqual([
      { args: { tabId: 'live-payouts', isByHand: true } },
    ]);
    await waitFor(() => expect(store.getState().browserLends[OWNER_ID]).toBeUndefined());
  });

  it('keeps the mark of a host tab lent while a visited tab is shown', async () => {
    lends = [HOST_LEND];
    visitPayouts();
    await renderPane();

    await screen.findByRole('button', { name: 'Checkout, The Scout has this tab' });
  });
});

describe('the lend snapshot', () => {
  it('loads only after the event listener is registered', async () => {
    let register: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      register = resolve;
    });
    vi.mocked(listen).mockImplementation(async (event, handler) => {
      await gate;
      handlers.set(event, [...(handlers.get(event) ?? []), handler]);
      return () => undefined;
    });

    await renderPane();
    expect(callsOf({ command: 'browser_tab_lends' })).toEqual([]);

    await act(async () => {
      register();
      await gate;
    });

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_lends' })).toEqual([{ args: { sessionId: HOST_ID } }]),
    );
  });

  it('drops the snapshot of a pane that unmounted before the listener was registered', async () => {
    let register: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      register = resolve;
    });
    vi.mocked(listen).mockImplementation(async (event, handler) => {
      await gate;
      handlers.set(event, [...(handlers.get(event) ?? []), handler]);
      return () => undefined;
    });

    await renderPane();
    cleanup();
    await act(async () => {
      register();
      await gate;
    });

    expect(callsOf({ command: 'browser_tab_lends' })).toEqual([]);
  });
});

describe('the all tabs list', () => {
  it('marks a lent row', async () => {
    lends = [lendOf({ tabId: 'live-report', sessionId: HOST_ID })];
    await renderPane();
    await screen.findByRole('button', { name: 'Report, The Scout has this tab' });

    fireEvent.click(await screen.findByRole('button', { name: /All tabs/ }));

    const option = await screen.findByRole('option', { name: 'Report, lent to the Lead' });
    expect(option.querySelector('[data-browser-lent]')).not.toBeNull();
  });
});
