// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { listen, type EventCallback } from '@tauri-apps/api/event';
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
import { agentPlace } from '../../../../store/slices/navigation/place';
import { aView, FIXTURE_ROOT } from '../../../auto/testing/autoViewFixtures';
import { ToastProvider } from '../../../../shared/components/Toast';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import type { BrowserTabFacts } from '../../types';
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
const CHECKOUT_URL = 'http://localhost:5173/checkout';
const READ_AT = new Date(2026, 11, 19, 19, 42).getTime();

type RowParams = {
  readonly id: string;
  readonly sessionId: typeof HOST_ID;
  readonly url: string;
  readonly title: string;
};

type FactsParams = {
  readonly tab: BrowserTab;
  readonly state?: BrowserTabFacts['state'];
};

type LendArgs = {
  readonly args: { readonly tabId: string; readonly sessionId: SessionId };
};

type EventParams = {
  readonly event: Partial<BrowserLendEvent>;
};

let store: StoryStore;
let handlers: Map<string, Array<EventCallback<unknown>>>;
let live: ReadonlyArray<BrowserTabFacts>;
let lends: ReadonlyArray<TabLend>;
let isBridgeOn: boolean;
let refusal: string | null;
let takeBackRefusal: string | null;
let lendGate: Promise<void> | null;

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

const factsOf = ({ tab, state = 'live' }: FactsParams): BrowserTabFacts => ({
  id: `live-${tab.id}`,
  sessionId: tab.sessionId ?? HOST_ID,
  url: tab.url,
  title: tab.title,
  state,
  isShown: false,
  hiddenSinceMs: null,
  openerId: null,
  isPasskeyBlocked: false,
});

const CHECKOUT = rowOf({
  id: 'checkout',
  sessionId: HOST_ID,
  url: CHECKOUT_URL,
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
  url: 'http://localhost:5173/payouts',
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
  origin: 'http://localhost:5173',
  lentAt: 1,
  lastRead: null,
  ...READ_ONLY_FACTS,
});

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
        payload: {
          tabId: 'live-checkout',
          sessionId: HOST_ID,
          origin: 'http://localhost:5173',
          state: 'lent',
          endReason: null,
          lastRead: null,
          ...READ_ONLY_FACTS,
          ...event,
        },
      }),
    );
  });
};

const seed = ({
  rows,
  active,
}: {
  readonly rows: ReadonlyArray<BrowserTab>;
  readonly active: string;
}) => {
  const hostRows = rows.filter((row) => row.sessionId === HOST_ID);
  store.setState({
    browserSessionTabs: { [HOST_ID]: hostRows, [OWNER_ID]: [PAYOUTS] },
    browserActiveTab: { [HOST_ID]: active, [OWNER_ID]: PAYOUTS.id },
    browserShownPin: { [HOST_ID]: null, [OWNER_ID]: null },
    browserLiveTabs: {
      [HOST_ID]: Object.fromEntries(hostRows.map((row) => [row.id, `live-${row.id}`])),
      [OWNER_ID]: { [PAYOUTS.id]: `live-${PAYOUTS.id}` },
    },
  });
};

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

const openMenu = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
  return screen.findByRole('menu', { name: 'Page menu' });
};

const lendFromMenu = async () => {
  const menu = await openMenu();
  await act(async () => {
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Lend this tab to the Lead' }));
  });
};

const takeBackFromLine = async () => {
  const line = await screen.findByText(/The Lead can read this tab|of the Lead read/);
  const root = line.closest('[data-browser-lend]');
  if (!(root instanceof HTMLElement)) {
    throw new Error('The lend line is missing.');
  }
  await act(async () => {
    fireEvent.click(within(root).getByRole('button', { name: 'Take back' }));
  });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  handlers = new Map();
  lends = [];
  isBridgeOn = true;
  refusal = null;
  takeBackRefusal = null;
  lendGate = null;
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
  });
  seed({ rows: [CHECKOUT, REPORT], active: CHECKOUT.id });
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
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    query_bridge_serving: () => isBridgeOn,
    browser_tab_lends: ({ args }: LendArgs) =>
      lends.filter((lend) => lend.sessionId === args.sessionId),
    browser_tab_lend: async ({ args }: LendArgs) => {
      if (lendGate !== null) {
        await lendGate;
      }
      if (refusal !== null) {
        throw { kind: 'refused', message: refusal };
      }
      const lend = lendOf(args);
      lends = [...lends, lend];
      return lend;
    },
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

describe('the page menu row', () => {
  it('lends a live web tab: the row, the line, the mark and the take back row follow', async () => {
    await renderPane();

    await lendFromMenu();

    expect(callsOf({ command: 'browser_tab_lend' })).toEqual([
      { args: { tabId: 'live-checkout', sessionId: HOST_ID } },
    ]);
    expect(
      await screen.findByText('The Lead can read this tab while it stays on localhost:5173.'),
    ).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: /Checkout, lent to the Lead/ })).toHaveLength(1);
    const menu = await openMenu();
    expect(within(menu).queryByRole('menuitem', { name: 'Lend this tab to the Lead' })).toBeNull();
    expect(
      within(menu).queryAllByRole('menuitem', { name: 'Take back from the Lead' }),
    ).toHaveLength(1);
  });

  it('puts the row right under the send row', async () => {
    await renderPane();

    const menu = await openMenu();

    const names = within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.textContent ?? '');
    expect(names[1]).toContain('Lend this tab to the Lead');
  });

  it('offers no row for a local file', async () => {
    seed({ rows: [CHECKOUT, REPORT], active: REPORT.id });
    await renderPane();

    const menu = await openMenu();

    expect(within(menu).queryByRole('menuitem', { name: /Lend this tab/ })).toBeNull();
  });

  it('offers no row for a tab that is asleep', async () => {
    live = [factsOf({ tab: CHECKOUT, state: 'asleep' }), factsOf({ tab: REPORT })];
    await renderPane();

    const menu = await openMenu();

    expect(within(menu).queryByRole('menuitem', { name: /Lend this tab/ })).toBeNull();
  });

  it('offers no row while the bridge is not serving', async () => {
    isBridgeOn = false;
    await renderPane();

    const menu = await openMenu();

    expect(within(menu).queryByRole('menuitem', { name: /Lend this tab/ })).toBeNull();
  });

  it('shows the refusal in the pane and keeps the state as it was', async () => {
    refusal = 'lend_unavailable';
    await renderPane();

    await lendFromMenu();

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      "Lending a tab isn't available here.",
    );
    expect(store.getState().browserLends).toEqual({});
    expect(screen.queryByText(/The Lead can read this tab/)).toBeNull();
  });

  it('offers no row while the session has no Lead', async () => {
    store.setState({ sessionPhaseRuns: { [HOST_ID]: [] } });
    await renderPane();

    const menu = await openMenu();

    expect(within(menu).queryByRole('menuitem', { name: /Lend this tab/ })).toBeNull();
  });

  it('drops a refusal that arrives after the shown tab changed', async () => {
    refusal = 'lend_unavailable';
    let release: () => void = () => undefined;
    lendGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await renderPane();

    await lendFromMenu();
    act(() => {
      store.setState({ browserActiveTab: { [HOST_ID]: REPORT.id, [OWNER_ID]: PAYOUTS.id } });
    });
    await act(async () => {
      release();
      await Promise.resolve();
    });

    await waitFor(() => expect(callsOf({ command: 'browser_tab_lend' })).toHaveLength(1));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lends the tab of a row from its own menu, not the shown one', async () => {
    seed({ rows: [CHECKOUT, REPORT], active: REPORT.id });
    await renderPane();

    const list = screen.getByRole('navigation', { name: 'Browser tabs' });
    fireEvent.contextMenu(within(list).getByText('Checkout'));
    const row = await screen.findByRole('menuitem', { name: 'Lend this tab to the Lead' });
    await act(async () => {
      fireEvent.click(row);
    });

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_lend' })).toEqual([
        { args: { tabId: 'live-checkout', sessionId: HOST_ID } },
      ]),
    );
  });

  it('takes a lent tab back from the row of its own menu', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    seed({ rows: [CHECKOUT, REPORT], active: REPORT.id });
    await renderPane();
    await screen.findByRole('button', { name: /Checkout, lent to the Lead/ });

    const list = screen.getByRole('navigation', { name: 'Browser tabs' });
    fireEvent.contextMenu(within(list).getByText('Checkout'));
    const row = await screen.findByRole('menuitem', { name: 'Take back from the Lead' });
    await act(async () => {
      fireEvent.click(row);
    });

    await waitFor(() =>
      expect(callsOf({ command: 'browser_tab_take_back' })).toEqual([
        { args: { tabId: 'live-checkout' } },
      ]),
    );
  });
});

describe('the lend line', () => {
  it('shows a lend the host already holds when the pane mounts', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];

    await renderPane();

    expect(
      await screen.findByText('The Lead can read this tab while it stays on localhost:5173.'),
    ).toBeTruthy();
  });

  it('says who read what and when after a read event, and names the page and the console once both were read', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);

    emit({ event: { lastRead: { at: READ_AT, what: 'page', role: 'scout' } } });

    const time = formatClock({ at: READ_AT });
    expect(
      await screen.findByText(`A Scout of the Lead read the page, last at ${time}.`),
    ).toBeTruthy();

    emit({ event: { lastRead: { at: READ_AT, what: 'console', role: 'scout' } } });

    expect(
      await screen.findByText(
        `A Scout of the Lead read the page and its console, last at ${time}.`,
      ),
    ).toBeTruthy();
  });

  it('offers Open the Lead only after a read, and opens the Lead of the session', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    const navigate = vi.fn();
    store.setState({ autoTreeViews: { [HOST_ID]: [aView({})] }, navigate });
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);
    expect(screen.queryByRole('button', { name: 'Open the Lead' })).toBeNull();

    emit({ event: { lastRead: { at: READ_AT, what: 'page', role: 'reviewer' } } });
    const open = await screen.findByRole('button', { name: 'Open the Lead' });
    fireEvent.click(open);

    expect(navigate).toHaveBeenCalledWith({
      to: agentPlace({ sessionId: HOST_ID, agentId: FIXTURE_ROOT }),
    });
    expect(await screen.findByText(/A Reviewer of the Lead read the page/)).toBeTruthy();
  });

  it('says the tab left its origin and offers Lend again and Dismiss', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);

    emit({ event: { state: 'ended', endReason: 'origin' } });

    expect(
      await screen.findByText('The Lead can no longer read this tab: it left localhost:5173.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Checkout, lent to the Lead/ })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lend again' }));
    });
    expect(
      await screen.findByText('The Lead can read this tab while it stays on localhost:5173.'),
    ).toBeTruthy();
    expect(callsOf({ command: 'browser_tab_lend' })).toHaveLength(1);
  });

  it('drops the ended line on Dismiss', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);
    emit({ event: { state: 'ended', endReason: 'origin' } });
    await screen.findByText(/can no longer read this tab/);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByText(/can no longer read this tab/)).toBeNull();
    expect(store.getState().browserLends).toEqual({});
  });

  it('takes the tab back from the line: no line, one toast', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);

    await takeBackFromLine();
    emit({ event: { state: 'ended', endReason: 'taken' } });

    await waitFor(() => expect(screen.queryByText(/The Lead can read this tab/)).toBeNull());
    expect(callsOf({ command: 'browser_tab_take_back' })).toEqual([
      { args: { tabId: 'live-checkout' } },
    ]);
    expect(await screen.findByText('You have this tab again.')).toBeTruthy();
    expect(screen.queryByText(/can no longer read this tab/)).toBeNull();
  });

  it('shows no line for a tab that ended with its tab, session or window', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);

    emit({ event: { state: 'ended', endReason: 'closed' } });

    await waitFor(() => expect(screen.queryByText(/The Lead can/)).toBeNull());
    expect(store.getState().browserLends).toEqual({});
  });

  it('keeps the old line and shows the reason when a take back is refused', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    takeBackRefusal = 'tab-gone';
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);

    await takeBackFromLine();

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'This tab closed. Open the page again.',
    );
    expect(screen.queryAllByText(/The Lead can read this tab/)).toHaveLength(1);
  });
});

describe('a lent tab shown in a visit', () => {
  beforeEach(() => {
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
  });

  it('shows the line of the owner session and takes the tab back for that session', async () => {
    lends = [lendOf({ tabId: 'live-payouts', sessionId: OWNER_ID })];
    await renderPane();

    expect(
      await screen.findByText('The Lead can read this tab while it stays on localhost:5173.'),
    ).toBeTruthy();
    await takeBackFromLine();

    expect(callsOf({ command: 'browser_tab_take_back' })).toEqual([
      { args: { tabId: 'live-payouts' } },
    ]);
    await waitFor(() => expect(screen.queryByText(/The Lead can read this tab/)).toBeNull());
  });

  it('offers no new lend from a visit, but a take back row for a lent tab', async () => {
    await renderPane();
    const plain = await openMenu();
    expect(within(plain).queryByRole('menuitem', { name: /Lend this tab/ })).toBeNull();
    cleanup();

    lends = [lendOf({ tabId: 'live-payouts', sessionId: OWNER_ID })];
    await renderPane();
    await screen.findByText(/The Lead can read this tab/);
    const menu = await openMenu();

    expect(
      within(menu).queryAllByRole('menuitem', { name: 'Take back from the Lead' }),
    ).toHaveLength(1);
  });
});

describe('a visit next to the tabs of the host session', () => {
  beforeEach(() => {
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
  });

  it('keeps the mark and the take back of a host tab lent while a visited tab is shown', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    await renderPane();

    const mark = await screen.findByRole('button', { name: /Checkout, lent to the Lead/ });
    expect(mark).toBeTruthy();
  });

  it('takes a host tab back for the host session while a visited tab is shown', async () => {
    lends = [lendOf({ tabId: 'live-checkout', sessionId: HOST_ID })];
    await renderPane();
    await screen.findByRole('button', { name: /Checkout, lent to the Lead/ });

    const list = screen.getByRole('navigation', { name: 'Browser tabs' });
    fireEvent.contextMenu(within(list).getByText('Checkout'));
    const item = await screen.findByRole('menuitem', { name: 'Take back from the Lead' });
    await act(async () => {
      fireEvent.click(item);
    });

    await waitFor(() => expect(store.getState().browserLends[HOST_ID]).toBeUndefined());
    expect(callsOf({ command: 'browser_tab_take_back' })).toEqual([
      { args: { tabId: 'live-checkout' } },
    ]);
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
    await screen.findByRole('button', { name: /Report, lent to the Lead/ });

    fireEvent.click(await screen.findByRole('button', { name: /All tabs/ }));

    const option = await screen.findByRole('option', { name: 'Report, lent to the Lead' });
    expect(option.querySelector('[data-browser-lent]')).not.toBeNull();
  });
});
