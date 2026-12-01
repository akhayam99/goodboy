// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import type { BrowserConsoleEntry, BrowserConsoleRead, BrowserTabFacts } from '../../types';
import { BrowserStudio } from '../BrowserStudio';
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
const SESSION_ID = nextSessionId();
const LOCAL_URL = 'http://localhost:5005/start';
const SEEN_KEY = 'goodboy:browser-sign-in-notice:v1';
const NOTICE_TITLE = 'This browser keeps its own sign-ins for Harborline';

type EntriesParams = {
  readonly entries: ReadonlyArray<BrowserConsoleEntry>;
};

let store: StoryStore;
let entries: ReadonlyArray<BrowserConsoleEntry>;

const row: BrowserTab = {
  id: 'row-1',
  sessionId: SESSION_ID,
  projectId: null,
  url: LOCAL_URL,
  title: 'Start',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};

const facts: BrowserTabFacts = {
  id: 'live-1',
  sessionId: SESSION_ID,
  url: LOCAL_URL,
  title: 'Start',
  state: 'live',
  isShown: true,
  hiddenSinceMs: null,
  openerId: null,
  isPasskeyBlocked: false,
};

const REFUSED_GRAPHQL: BrowserConsoleEntry = {
  seq: 1,
  kind: 'network',
  level: 'error',
  text: '/graphql',
  source: null,
  method: 'POST',
  status: 401,
  network: null,
  error: null,
};

const PLAIN_LOG: BrowserConsoleEntry = {
  seq: 2,
  kind: 'console',
  level: 'info',
  text: 'ledger-core: page mounted',
  source: null,
  method: null,
  status: null,
  network: null,
  error: null,
};

const heard = ({ entries: list }: EntriesParams): BrowserConsoleRead => ({
  doc: 'k3x9',
  entries: list,
  watermark: 0,
  isHeard: true,
});

const renderPane = async () => {
  render(
    <ToastProvider>
      <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
    </ToastProvider>,
  );
  await screen.findByRole('button', { name: 'Edit address, Start, localhost:5005' });
};

const renderPage = async () => {
  store.getState().switchStudio({
    studio: { kind: 'browser', sessionId: SESSION_ID, tabId: row.id },
  });
  render(
    <ToastProvider>
      <BrowserStudio sessionId={SESSION_ID} tabId={row.id} onClose={() => undefined} />
    </ToastProvider>,
  );
  await screen.findByRole('button', { name: 'Edit address, Start, localhost:5005' });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  entries = [REFUSED_GRAPHQL, PLAIN_LOG];
  localStorage.removeItem(SEEN_KEY);
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' })],
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    currentSessionId: SESSION_ID,
    browserSessionTabs: { [SESSION_ID]: [row] },
    browserActiveTab: { [SESSION_ID]: row.id },
    browserShownPin: { [SESSION_ID]: null },
    browserLiveTabs: { [SESSION_ID]: { [row.id]: facts.id } },
  });
  store.getState().openDrawer({ kind: 'browser', sessionId: SESSION_ID, payload: null });
  stubStoryInvoke({
    browser_tab_rows_list: [row],
    browser_workspace_tab_rows_list: [row],
    browser_tab_list: [facts],
    browser_tab_place: null,
    browser_tab_show: facts,
    browser_tab_hide: facts,
    browser_history_state: null,
    browser_favicon: null,
    browser_console_read: () => heard({ entries }),
    monitor_snapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true },
    process_ledger_list: [],
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the sign-in notice of the browser', () => {
  it('says the browser keeps its own sign-ins once the page is refused', async () => {
    await renderPane();

    await screen.findByText(NOTICE_TITLE);
    screen.getByText('Sign in here once, or open the page in your browser.');
    screen.getByRole('button', { name: 'Open in your browser' });
    screen.getByRole('button', { name: 'Dismiss' });
  });

  it('shows the same notice on the full page', async () => {
    await renderPage();

    await screen.findByText(NOTICE_TITLE);
  });

  it('stays silent while the page raises no sign-in error', async () => {
    entries = [PLAIN_LOG];
    await renderPane();

    await waitFor(() => expect(screen.queryByText(NOTICE_TITLE)).toBeNull());
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
  });

  it('hides for good on Dismiss, for that site in that workspace only', async () => {
    await renderPane();
    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));

    expect(screen.queryByText(NOTICE_TITLE)).toBeNull();
    expect(JSON.parse(localStorage.getItem(SEEN_KEY) ?? 'null')).toEqual([
      `${WORKSPACE_ID}|localhost`,
    ]);

    cleanup();
    await renderPane();

    await waitFor(() => expect(screen.queryByText(NOTICE_TITLE)).toBeNull());
  });
});
