// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import type { BrowserTabFacts } from '../../types';
import type { IsoDateTime } from '@goodboy/types';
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
const PAGE_URL = 'https://acme.example/orders';
const VIEW_RECT = new DOMRect(480, 96, 640, 720);
const MENU_RECT = new DOMRect(300, 200, 160, 240);
const QUESTION_RECT = new DOMRect(300, 200, 320, 180);
const NO_RECT = new DOMRect(0, 0, 0, 0);

const row: BrowserTab = {
  id: 'row-1',
  sessionId: SESSION_ID,
  projectId: null,
  url: PAGE_URL,
  title: 'Orders',
  position: 0,
  createdAt: 1,
  updatedAt: 1,
};

const facts: BrowserTabFacts = {
  id: 'live-1',
  sessionId: SESSION_ID,
  url: PAGE_URL,
  title: 'Orders',
  state: 'live',
  isShown: true,
  hiddenSinceMs: null,
  openerId: null,
  isPasskeyBlocked: false,
};

type CountParams = {
  readonly command: string;
};

type RectParams = {
  readonly element: Element;
};

let store: StoryStore;

const callCount = ({ command }: CountParams): number =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command).length;

const rectOf = ({ element }: RectParams): DOMRect => {
  if (element.matches('[data-browser-view]')) {
    return VIEW_RECT;
  }
  if (element.closest('[data-context-menu]') === null) {
    return NO_RECT;
  }
  return element.closest('[data-context-menu]')?.querySelector('[data-confirm-action]') === null
    ? MENU_RECT
    : QUESTION_RECT;
};

const RunRow = () => {
  const menu = useObjectMenuTrigger({ target: { kind: 'session', sessionId: SESSION_ID } });
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="ledger-core run"
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
    />
  );
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf({ element: this });
  });
  Object.defineProperty(Element.prototype, 'checkVisibility', {
    configurable: true,
    value: () => true,
  });
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    workspaces: [buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' })],
    sessions: [
      buildStorySession({
        id: SESSION_ID,
        workspaceId: WORKSPACE_ID,
        archivedAt: '2026-10-06T09:00:00.000Z' as IsoDateTime,
      }),
    ],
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
    browser_tab_row_save: row,
    browser_tab_list: [facts],
    browser_tab_place: null,
    browser_tab_show: facts,
    browser_tab_hide: facts,
    browser_history_state: null,
    browser_favicon: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    monitor_snapshot: { listeners: [], processes: [], takenAt: 1, isPlatformSupported: true },
    process_ledger_list: [],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(Element.prototype, 'checkVisibility');
});

describe('a question of the right click menu over the page', () => {
  it('hides the page while the question crosses it, and shows it again after Cancel', async () => {
    render(
      <ToastProvider>
        <ObjectMenuProvider>
          <RunRow />
          <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
        </ObjectMenuProvider>
      </ToastProvider>,
    );
    await waitFor(() => expect(callCount({ command: 'browser_tab_show' })).toBe(1));

    fireEvent.contextMenu(screen.getByRole('button', { name: 'ledger-core run' }));
    const remove = await screen.findByRole('menuitem', { name: /^Delete/ });
    expect(callCount({ command: 'browser_tab_hide' })).toBe(0);

    fireEvent.click(remove);
    screen.getByRole('button', { name: 'Cancel' });
    await waitFor(() => expect(callCount({ command: 'browser_tab_hide' })).toBe(1));
    expect(document.querySelector('[data-browser-cover]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(callCount({ command: 'browser_tab_show' })).toBe(2));
  });
});
