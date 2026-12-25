// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { listen } from '@tauri-apps/api/event';
import type { SessionId } from '@goodboy/types';
import { nextProjectId, nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { NeedsYouAnnouncementBridge } from '../../../../app/components/NeedsYouAnnouncementBridge';
import { ToastProvider } from '../../../../shared/components/Toast';
import { browserPaneRequests } from '../../browserPaneRequests';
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

const OPENED = 'browser://tab-opened';
const ENDED = 'browser://tab-ended';
const REFUSED = 'browser://popup-refused';
const WORKSPACE_ID = nextWorkspaceId();
const SESSION_ID = nextSessionId();
const HOST_SESSION_ID = nextSessionId();
const PROJECT_ID = nextProjectId();
const PROVIDER_URL = 'https://id.cascadia.example/authorize';

type HearParams = { readonly event: string; readonly payload: unknown };
type IdParams = { readonly id: string };
type RowParams = IdParams & { readonly sessionId?: SessionId };
type SaveArgs = { readonly args: { readonly id: string; readonly url: string } };
type DeleteArgs = { readonly args: IdParams };
type ReorderArgs = { readonly args: { readonly ids: ReadonlyArray<string> } };
type PaneParams = { readonly sessionId?: SessionId };
type SaveGate = { readonly gate: Promise<void> };

let store: StoryStore;
let rows: BrowserTab[];
let handlers: Map<string, Set<(payload: unknown) => void>>;

const rowOf = ({ id, sessionId = SESSION_ID }: RowParams): BrowserTab => ({
  id,
  sessionId,
  projectId: null,
  url: `https://${id}.harborline.example/`,
  title: id,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const factsOf = ({ id }: IdParams): BrowserTabFacts => ({
  id,
  sessionId: SESSION_ID,
  url: PROVIDER_URL,
  title: '',
  state: 'asleep',
  isShown: false,
  hiddenSinceMs: 1,
  openerId: 'live-site',
  isPasskeyBlocked: false,
});

const hear = async ({ event, payload }: HearParams) => {
  await act(async () => {
    handlers.get(event)?.forEach((tell) => tell(payload));
  });
};

const popupOpens = () => hear({ event: OPENED, payload: factsOf({ id: 'popup' }) });

const popupEnds = () =>
  hear({
    event: ENDED,
    payload: { tabId: 'popup', sessionId: SESSION_ID, openerId: 'live-site' },
  });

const stubHost = ({ gate }: SaveGate = { gate: Promise.resolve() }) => {
  stubStoryInvoke({
    browser_tab_rows_list: () => rows,
    browser_workspace_tab_rows_list: () => rows,
    browser_tab_row_save: async ({ args }: SaveArgs) => {
      await gate;
      const saved = { ...rowOf({ id: args.id }), url: args.url };
      rows = rows.some((row) => row.id === saved.id)
        ? rows.map((row) => (row.id === saved.id ? saved : row))
        : [...rows, saved];
      return saved;
    },
    browser_tab_row_delete: ({ args }: DeleteArgs) => {
      rows = rows.filter((row) => row.id !== args.id);
      return null;
    },
    browser_tab_rows_reorder: ({ args }: ReorderArgs) => {
      rows = args.ids.flatMap((id) => rows.filter((row) => row.id === id));
      return rows;
    },
    browser_tab_list: () => [factsOf({ id: 'popup' })],
    browser_tab_place: null,
    browser_tab_show: ({ args }: { readonly args: { readonly tabId: string } }) =>
      factsOf({ id: args.tabId }),
    browser_tab_hide: ({ args }: { readonly args: { readonly tabId: string } }) =>
      factsOf({ id: args.tabId }),
    browser_history_state: null,
    browser_tab_trail: () => [],
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
  });
};

const renderPane = async ({ sessionId = SESSION_ID }: PaneParams = {}) => {
  render(
    <ToastProvider>
      <NeedsYouAnnouncementBridge />
      <BrowserPane sessionId={sessionId} onClose={() => undefined} />
    </ToastProvider>,
  );
  await waitFor(() => {
    for (const event of [OPENED, ENDED, REFUSED]) {
      expect(handlers.get(event)?.size ?? 0).toBeGreaterThan(0);
    }
  });
};

const tabIds = () => (store.getState().browserSessionTabs[SESSION_ID] ?? []).map((tab) => tab.id);
const activeTab = () => store.getState().browserActiveTab[SESSION_ID];

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  rows = [rowOf({ id: 'site' }), rowOf({ id: 'docs' })];
  handlers = new Map();
  browserPaneRequests.ended.clear();
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: {
        currentWindow: { label: 'main' },
        currentWebview: { label: 'main', windowLabel: 'main' },
      },
    },
  });
  vi.mocked(listen).mockImplementation(async (event, handler) => {
    const heard = handlers.get(event) ?? new Set();
    const tell = (payload: unknown) => Reflect.apply(handler, null, [{ event, id: 1, payload }]);
    heard.add(tell);
    handlers.set(event, heard);
    return () => heard.delete(tell);
  });
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [
      buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID }),
      buildStorySession({ id: HOST_SESSION_ID, workspaceId: WORKSPACE_ID }),
    ],
    browserSessionTabs: { [SESSION_ID]: rows },
    browserActiveTab: { [SESSION_ID]: 'site' },
    browserShownPin: { [SESSION_ID]: null },
    browserLiveTabs: { [SESSION_ID]: { site: 'live-site', docs: 'live-docs' } },
  });
  stubHost();
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('a window a page opens', () => {
  it('opens in front beside its opener and gives the opener back when it closes itself', async () => {
    await renderPane();

    await popupOpens();
    await waitFor(() => expect(tabIds()).toEqual(['site', 'popup', 'docs']));
    expect(activeTab()).toBe('popup');

    await popupEnds();
    await waitFor(() => expect(tabIds()).toEqual(['site', 'docs']));
    expect(activeTab()).toBe('site');
    expect(rows.map((row) => row.id)).toEqual(['site', 'docs']);
    expect(store.getState().browserLiveTabs[SESSION_ID]).toEqual({
      site: 'live-site',
      docs: 'live-docs',
    });
    expect(store.getState().browserClosedTabs[SESSION_ID] ?? []).toEqual([]);
  });

  it('leaves no tab when it closes itself before its row was saved', async () => {
    let release: () => void = () => undefined;
    stubHost({
      gate: new Promise<void>((resolve) => {
        release = resolve;
      }),
    });
    await renderPane();

    await popupOpens();
    await popupEnds();
    await act(async () => release());

    await waitFor(() => expect(rows.map((row) => row.id)).toEqual(['site', 'docs']));
    await waitFor(() => expect(tabIds()).toEqual(['site', 'docs']));
    expect(activeTab()).toBe('site');
    expect(store.getState().browserLiveTabs[SESSION_ID]?.popup).toBeUndefined();
    expect(
      storySpies.tauriInvoke.mock.calls.filter(([name]) => name === 'browser_tab_close'),
    ).toEqual([]);
  });

  it('keeps the tab the person moved to meanwhile', async () => {
    await renderPane();
    await popupOpens();
    await waitFor(() => expect(activeTab()).toBe('popup'));
    act(() => store.getState().activateBrowserTab({ sessionId: SESSION_ID, tabId: 'docs' }));

    await popupEnds();

    await waitFor(() => expect(tabIds()).toEqual(['site', 'docs']));
    expect(activeTab()).toBe('docs');
  });

  it('gives back a pinned opener', async () => {
    const pin: BrowserTab = { ...rowOf({ id: 'pin' }), sessionId: null, projectId: PROJECT_ID };
    store.setState({
      browserProjectPins: { [PROJECT_ID]: [pin] },
      browserShownPin: { [SESSION_ID]: 'pin' },
      browserLiveTabs: { [SESSION_ID]: { pin: 'live-site' } },
    });
    await renderPane();
    await popupOpens();
    await waitFor(() => expect(activeTab()).toBe('popup'));
    expect(store.getState().browserShownPin[SESSION_ID]).toBeNull();

    await popupEnds();

    await waitFor(() => expect(tabIds()).not.toContain('popup'));
    expect(store.getState().browserShownPin[SESSION_ID]).toBe('pin');
  });

  it('is visited with its opener from the pane of another session', async () => {
    await renderPane({ sessionId: HOST_SESSION_ID });
    act(() => {
      store.getState().visitBrowserTab({
        hostSessionId: HOST_SESSION_ID,
        ownerSessionId: SESSION_ID,
        tabId: 'site',
      });
    });
    const visitedTab = () => store.getState().browserVisitedTab[HOST_SESSION_ID]?.tabId;

    await popupOpens();
    await waitFor(() => expect(visitedTab()).toBe('popup'));
    await popupEnds();

    await waitFor(() => expect(visitedTab()).toBe('site'));
  });

  it('says under the address why a window did not open, for the shown page only', async () => {
    await renderPane();
    const refused = { openerId: 'live-docs', sessionId: SESSION_ID, reason: 'not-web-address' };

    await hear({ event: REFUSED, payload: refused });
    expect(screen.queryByRole('alert')).toBeNull();

    await hear({ event: REFUSED, payload: { ...refused, openerId: 'live-site' } });
    expect(screen.getByRole('alert').textContent).toBe(
      "This page asked for a window that can't open here.",
    );

    await hear({
      event: REFUSED,
      payload: { openerId: 'live-site', sessionId: SESSION_ID, reason: 'too-many-popups' },
    });
    expect(screen.getByRole('alert').textContent).toBe(
      'This page opened too many tabs. Close one and try again.',
    );
  });
});
