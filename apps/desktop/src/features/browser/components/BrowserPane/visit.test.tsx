// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  buildStoryWorkspace,
  openStorySqlite,
  storySqlite,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { ToastProvider } from '../../../../shared/components/Toast';
import { openBeside } from '../../openBeside';
import { showBrowserTab } from '../../showBrowserTab';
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
const HOST_GOAL = 'Ship ledger-core';
const OWNER_GOAL = 'Fix notify-relay';

type RowParams = {
  readonly id: string;
  readonly sessionId: typeof HOST_ID;
  readonly url: string;
  readonly title: string;
};

type OwnerArgs = {
  readonly args: { readonly owner: { readonly sessionId: string } };
};

type CommandParams = {
  readonly command: string;
};

type IdArgs = {
  readonly args: { readonly id: string; readonly url?: string; readonly title?: string };
};

type TabArgs = {
  readonly args: { readonly tabId: string };
};

let store: StoryStore;
let live: ReadonlyArray<BrowserTabFacts> = [];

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

const HOST_TAB = rowOf({
  id: 'host-tab',
  sessionId: HOST_ID,
  url: 'http://localhost:5173/checkout',
  title: 'Checkout',
});
const OWNER_TAB = rowOf({
  id: 'owner-tab',
  sessionId: OWNER_ID,
  url: 'http://localhost:5173/payouts',
  title: 'Payouts',
});

type FactsParams = {
  readonly tab: BrowserTab;
};

const factsOf = ({ tab }: FactsParams): BrowserTabFacts => ({
  id: `live-${tab.id}`,
  sessionId: tab.sessionId ?? HOST_ID,
  url: tab.url,
  title: tab.title,
  state: 'live',
  isShown: false,
  hiddenSinceMs: null,
  openerId: null,
  isPasskeyBlocked: false,
});

const callsOf = ({ command }: CommandParams) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  live = [factsOf({ tab: HOST_TAB }), factsOf({ tab: OWNER_TAB })];
  await openStorySqlite();
  const workspace = buildStoryWorkspace({
    id: WORKSPACE_ID,
    name: 'Harborline',
    slug: 'harborline',
  });
  const sessions = [
    buildStorySession({ id: HOST_ID, workspaceId: WORKSPACE_ID, goal: HOST_GOAL }),
    buildStorySession({ id: OWNER_ID, workspaceId: WORKSPACE_ID, goal: OWNER_GOAL }),
  ];
  await insertWorkspace({ db: storySqlite(), workspace });
  for (const session of sessions) {
    await insertSession(storySqlite(), session);
  }
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: HOST_ID,
    sessions,
    browserSessionTabs: { [HOST_ID]: [HOST_TAB], [OWNER_ID]: [OWNER_TAB] },
    browserActiveTab: { [HOST_ID]: HOST_TAB.id, [OWNER_ID]: OWNER_TAB.id },
    browserShownPin: { [HOST_ID]: null, [OWNER_ID]: null },
    browserLiveTabs: {
      [HOST_ID]: { [HOST_TAB.id]: `live-${HOST_TAB.id}` },
      [OWNER_ID]: { [OWNER_TAB.id]: `live-${OWNER_TAB.id}` },
    },
  });
  store.getState().openDrawer({ kind: 'browser', sessionId: HOST_ID, payload: null });
  stubStoryInvoke({
    browser_tab_rows_list: ({ args }: OwnerArgs) =>
      args.owner.sessionId === OWNER_ID ? [OWNER_TAB] : [HOST_TAB],
    browser_workspace_tab_rows_list: () => [HOST_TAB, OWNER_TAB],
    browser_tab_list: () => live,
    browser_visits_list: [],
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
    browser_tab_place: null,
    browser_tab_show: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_hide: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_row_delete: null,
    browser_session_tab_rows_delete: null,
    scratch_dir_remove: null,
    browser_tab_reload: null,
    browser_tab_open: ({ args }: IdArgs) =>
      factsOf({ tab: rowOf({ id: args.id, sessionId: HOST_ID, url: OWNER_TAB.url, title: '' }) }),
    browser_tab_row_save: ({ args }: IdArgs) =>
      rowOf({
        id: args.id,
        sessionId: HOST_ID,
        url: args.url ?? OWNER_TAB.url,
        title: args.title ?? '',
      }),
    browser_tab_close: ({ args }: TabArgs) => {
      live = live.filter((facts) => facts.id !== args.tabId);
      return null;
    },
  });
});

afterEach(cleanup);

const renderPane = async (): Promise<HTMLElement> => {
  render(
    <ToastProvider>
      <BrowserPane sessionId={HOST_ID} onClose={() => undefined} />
    </ToastProvider>,
  );
  return screen.findByRole('navigation', { name: 'Browser tabs' });
};

type FieldParams = {
  readonly field: HTMLElement;
};

const submitForm = ({ field }: FieldParams): void => {
  const form = field.closest('form');
  if (form === null) {
    throw new Error('The address field sits in no form.');
  }
  fireEvent.submit(form);
};

const visit = (): void => {
  act(() => showBrowserTab({ sessionId: OWNER_ID, tabId: OWNER_TAB.id }));
};

describe('visiting a tab of another session', () => {
  it('shows it in the pane and keeps the drawer on the session you are in', async () => {
    const tabs = await renderPane();

    visit();

    expect(store.getState().drawer?.sessionId).toBe(HOST_ID);
    expect(store.getState().browserVisitedTab[HOST_ID]).toEqual({
      ownerSessionId: OWNER_ID,
      tabId: OWNER_TAB.id,
      ownerTitle: OWNER_GOAL,
      end: null,
    });
    expect(store.getState().browserActiveTab[HOST_ID]).toBe(HOST_TAB.id);
    within(tabs).getByRole('button', { name: `Payouts, from ${OWNER_GOAL}` });
    screen.getByText(
      `From ${OWNER_GOAL}. Send to agent and Select an element work in that session.`,
    );
    expect(screen.queryByRole('button', { name: 'Select an element' })).toBeNull();
  });

  it('hides the agent doors while visiting and brings them back after', async () => {
    await renderPane();
    screen.getByRole('button', { name: 'Select an element' });

    visit();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Select an element' })).toBeNull(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Page menu' }));
    expect(screen.queryByRole('menuitem', { name: /Send to/ })).toBeNull();

    act(() => store.getState().activateBrowserTab({ sessionId: HOST_ID, tabId: HOST_TAB.id }));
    await waitFor(() => screen.getByRole('button', { name: 'Select an element' }));
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull();
  });

  it('switches to the owner session with its tab on Open', async () => {
    await renderPane();
    visit();

    fireEvent.click(await screen.findByRole('button', { name: `Open ${OWNER_GOAL}` }));

    expect(store.getState().drawer?.sessionId).toBe(OWNER_ID);
    expect(store.getState().browserActiveTab[OWNER_ID]).toBe(OWNER_TAB.id);
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull();
  });

  it('ends when you pick one of your own tabs, a pin or a new tab', async () => {
    await renderPane();
    visit();
    act(() => store.getState().showBrowserPin({ sessionId: HOST_ID, tabId: 'pin-1' }));
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull();

    visit();
    await store.getState().openBrowserTab({
      sessionId: HOST_ID,
      tabId: 'host-new',
      url: 'http://localhost:5173/new',
      title: 'New',
    });
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull();
  });

  it('closes the tab for its owner when closed from the visiting pane', async () => {
    const tabs = await renderPane();
    visit();

    fireEvent.click(await within(tabs).findByRole('button', { name: 'Close Payouts' }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(1));
    expect(callsOf({ command: 'browser_tab_close' })[0]?.[1]).toEqual({
      args: { tabId: `live-${OWNER_TAB.id}` },
    });
    await waitFor(() => expect(store.getState().browserSessionTabs[OWNER_ID]).toEqual([]));
    expect(store.getState().browserSessionTabs[HOST_ID]).toEqual([HOST_TAB]);
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull();
    const rowDelete = callsOf({ command: 'browser_tab_row_delete' })[0]?.[1];
    expect(JSON.stringify(rowDelete)).toContain(OWNER_ID);
  });

  it('falls back with a line when the owner is archived', async () => {
    const tabs = await renderPane();
    visit();
    await within(tabs).findByRole('button', { name: `Payouts, from ${OWNER_GOAL}` });

    await act(() => store.getState().archiveTask(OWNER_ID));

    await screen.findByText(`${OWNER_GOAL} was archived, its tab closed.`);
    within(tabs).getByRole('button', { name: 'Checkout' });
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull();
    expect(store.getState().drawer?.sessionId).toBe(HOST_ID);
  });

  it('says the owner was deleted, not archived, when its session is deleted', async () => {
    const tabs = await renderPane();
    visit();
    await within(tabs).findByRole('button', { name: `Payouts, from ${OWNER_GOAL}` });

    await act(() => store.getState().deleteTask(OWNER_ID));

    await screen.findByText(`${OWNER_GOAL} was deleted, its tab closed.`);
    expect(screen.queryByText(/was archived/)).toBeNull();
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull();
  });

  it('ends the visit when a row reload drops the owner tab', async () => {
    const tabs = await renderPane();
    visit();
    await within(tabs).findByRole('button', { name: `Payouts, from ${OWNER_GOAL}` });

    act(() => store.setState({ browserSessionTabs: { [HOST_ID]: [HOST_TAB], [OWNER_ID]: [] } }));

    await waitFor(() => expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull());
    within(tabs).getByRole('button', { name: 'Checkout' });
  });

  it('saves the new address on the owner session when a visited tab has no live view', async () => {
    live = [factsOf({ tab: HOST_TAB })];
    store.setState({ browserLiveTabs: { [HOST_ID]: { [HOST_TAB.id]: `live-${HOST_TAB.id}` } } });
    const tabs = await renderPane();
    visit();
    await within(tabs).findByRole('button', { name: `Payouts, from ${OWNER_GOAL}` });
    fireEvent.click(screen.getByRole('button', { name: /Edit address/ }));
    const field = await screen.findByRole('combobox', { name: 'Address or search' });

    fireEvent.change(field, { target: { value: 'http://localhost:5173/refunds' } });
    submitForm({ field });

    await waitFor(() => expect(callsOf({ command: 'browser_tab_row_save' })).toHaveLength(1));
    const saved = callsOf({ command: 'browser_tab_row_save' })[0]?.[1];
    expect(JSON.stringify(saved)).toContain(OWNER_ID);
    expect(JSON.stringify(saved)).not.toContain('tab-not-saved');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('drops a late visit for a tab that closed meanwhile', async () => {
    await renderPane();
    act(() => store.setState({ browserSessionTabs: { [HOST_ID]: [HOST_TAB], [OWNER_ID]: [] } }));

    visit();

    expect(store.getState().browserVisitedTab[HOST_ID]).toBeUndefined();
    expect(store.getState().drawer?.sessionId).toBe(HOST_ID);
    expect(store.getState().browserActiveTab[OWNER_ID]).toBe(OWNER_TAB.id);
  });

  it('opens the owner session as before when no pane is open', () => {
    store.getState().closeDrawer();

    showBrowserTab({ sessionId: OWNER_ID, tabId: OWNER_TAB.id });

    expect(store.getState().drawer?.sessionId).toBe(OWNER_ID);
    expect(store.getState().browserVisitedTab[HOST_ID]).toBeUndefined();
  });

  it('never lends a visited tab to the doors of the visiting session', async () => {
    await renderPane();
    visit();

    const outcome = await openBeside({
      sessionId: HOST_ID,
      target: { kind: 'web', url: OWNER_TAB.url },
    });

    expect(outcome).toBe('opened');
    expect(store.getState().browserActiveTab[HOST_ID]).not.toBe(OWNER_TAB.id);
    expect(store.getState().browserSessionTabs[OWNER_ID]).toEqual([OWNER_TAB]);
    expect(store.getState().browserSessionTabs[HOST_ID]).toHaveLength(2);
  });
});

type RectParams = {
  readonly element: Element;
};

const giveRect = ({ element }: RectParams) => {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(480, 96, 640, 720),
  });
  Object.defineProperty(element, 'checkVisibility', { configurable: true, value: () => true });
};

const failPlacement = () => {
  const handler = storySpies.tauriInvoke.getMockImplementation();
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    const placed: unknown =
      typeof args === 'object' && args !== null ? Reflect.get(args, 'args') : null;
    const tabId: unknown =
      typeof placed === 'object' && placed !== null ? Reflect.get(placed, 'tabId') : null;
    if (name === 'browser_tab_place' && tabId === `live-${OWNER_TAB.id}`) {
      throw { kind: 'refused', message: 'other-window' };
    }
    return handler?.(name, args);
  });
};

const failPlacementLater = () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const handler = storySpies.tauriInvoke.getMockImplementation();
  storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
    const placed: unknown =
      typeof args === 'object' && args !== null ? Reflect.get(args, 'args') : null;
    const tabId: unknown =
      typeof placed === 'object' && placed !== null ? Reflect.get(placed, 'tabId') : null;
    if (name === 'browser_tab_place' && tabId === `live-${OWNER_TAB.id}`) {
      await gate;
      throw { kind: 'refused', message: 'other-window' };
    }
    return handler?.(name, args);
  });
  return release;
};

const pickPayouts = async (): Promise<HTMLElement> => {
  fireEvent.click(screen.getByRole('button', { name: /Edit address/ }));
  const field = await screen.findByRole('combobox', { name: 'Address or search' });
  fireEvent.change(field, { target: { value: 'Payouts' } });
  return screen.findByRole('option', { name: /Payouts/ });
};

describe('a tab live in another window', () => {
  it('says so in the row and tries again when picked, clearing the old mark', async () => {
    await renderPane();
    act(() => store.getState().markBrowserTabElsewhere({ tabId: OWNER_TAB.id }));

    const row = await pickPayouts();
    expect(row.textContent).toContain('Open in another window');
    fireEvent.mouseDown(row);

    expect(store.getState().browserElsewhereTabs[OWNER_TAB.id]).toBeUndefined();
    expect(store.getState().browserVisitedTab[HOST_ID]?.tabId).toBe(OWNER_TAB.id);
    expect(store.getState().drawer?.sessionId).toBe(HOST_ID);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('marks the tab and ends the visit when the placement is refused as another window', async () => {
    installFakeResizeObserver();
    await renderPane();
    const view = await waitFor(() => {
      const found = document.querySelector('[data-browser-view]');
      if (found === null) {
        throw new Error('The pane draws no view placeholder yet.');
      }
      return found;
    });
    giveRect({ element: view });
    failPlacement();

    visit();

    await waitFor(() => expect(store.getState().browserElsewhereTabs[OWNER_TAB.id]).toBe(true));
    await waitFor(() => expect(store.getState().browserVisitedTab[HOST_ID]).toBeNull());
    expect(store.getState().drawer?.sessionId).toBe(HOST_ID);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('drops a late refusal of the visited tab once you are back on your own tab', async () => {
    installFakeResizeObserver();
    await renderPane();
    const view = await waitFor(() => {
      const found = document.querySelector('[data-browser-view]');
      if (found === null) {
        throw new Error('The pane draws no view placeholder yet.');
      }
      return found;
    });
    giveRect({ element: view });
    const release = failPlacementLater();

    visit();
    await waitFor(() =>
      expect(store.getState().browserVisitedTab[HOST_ID]?.tabId).toBe(OWNER_TAB.id),
    );
    act(() => store.getState().endBrowserVisit({ sessionId: HOST_ID }));
    release();
    await act(async () => {
      for (let tick = 0; tick < 20; tick += 1) {
        await Promise.resolve();
      }
    });

    expect(store.getState().browserElsewhereTabs).toEqual({});
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('forgets the mark when the tab reports closed', async () => {
    await renderPane();
    act(() => store.getState().markBrowserTabElsewhere({ tabId: OWNER_TAB.id }));
    live = [...live, { ...factsOf({ tab: OWNER_TAB }), id: OWNER_TAB.id, state: 'closed' }];

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() =>
      expect(store.getState().browserElsewhereTabs[OWNER_TAB.id]).toBeUndefined(),
    );
  });

  it('forgets the mark of the saved row when its engine tab reports closed', async () => {
    await renderPane();
    act(() => store.getState().markBrowserTabElsewhere({ tabId: OWNER_TAB.id }));
    live = [{ ...factsOf({ tab: OWNER_TAB }), state: 'closed' }];

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() =>
      expect(store.getState().browserElsewhereTabs[OWNER_TAB.id]).toBeUndefined(),
    );
  });
});
