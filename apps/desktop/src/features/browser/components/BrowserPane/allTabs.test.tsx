// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ALL_TABS_BUTTON_PX } from './allTabsButtonPx';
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
const HERE_ID = nextSessionId();
const OTHER_ID = nextSessionId();
const HERE_GOAL = 'Ship ledger-core';
const OTHER_GOAL = 'Fix notify-relay';

type RowParams = {
  readonly id: string;
  readonly sessionId: typeof HERE_ID;
  readonly path: string;
  readonly title: string;
};

type OwnerArgs = {
  readonly args: { readonly owner: { readonly sessionId: string } };
};

type ListParams = {
  readonly list: HTMLElement;
};

let store: StoryStore;
let stored: ReadonlyArray<BrowserTab> = [];

const rowOf = ({ id, sessionId, path, title }: RowParams): BrowserTab => ({
  id,
  sessionId,
  projectId: null,
  url: `https://harborline.acme.dev/${path}`,
  title,
  position: 0,
  createdAt: 1,
  updatedAt: 1,
});

const CHECKOUT = rowOf({ id: 'here-1', sessionId: HERE_ID, path: 'checkout', title: 'Checkout' });
const RATES = rowOf({ id: 'here-2', sessionId: HERE_ID, path: 'rates', title: 'Tax rates' });
const PAYOUTS = rowOf({ id: 'other-1', sessionId: OTHER_ID, path: 'payouts', title: 'Payouts' });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stored = [CHECKOUT, RATES, PAYOUTS];
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    currentSessionId: HERE_ID,
    sessions: [
      buildStorySession({ id: HERE_ID, workspaceId: WORKSPACE_ID, goal: HERE_GOAL }),
      buildStorySession({ id: OTHER_ID, workspaceId: WORKSPACE_ID, goal: OTHER_GOAL }),
    ],
    browserSessionTabs: { [HERE_ID]: [CHECKOUT, RATES], [OTHER_ID]: [PAYOUTS] },
    browserActiveTab: { [HERE_ID]: CHECKOUT.id, [OTHER_ID]: PAYOUTS.id },
    browserShownPin: { [HERE_ID]: null, [OTHER_ID]: null },
    browserLiveTabs: {},
  });
  store.getState().openDrawer({ kind: 'browser', sessionId: HERE_ID, payload: null });
  stubStoryInvoke({
    browser_tab_rows_list: ({ args }: OwnerArgs) =>
      stored.filter((row) => row.sessionId === args.owner.sessionId),
    browser_workspace_tab_rows_list: () => stored,
    browser_tab_list: () => [],
    browser_visits_list: [],
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
    browser_tab_place: null,
    browser_tab_hide: null,
    browser_tab_row_delete: null,
    browser_session_tab_rows_delete: null,
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type StripWidthParams = {
  readonly stripWidth: number;
};

type ObserverCallback = (
  entries: ReadonlyArray<{ readonly target: Element; readonly contentRect: { width: number } }>,
) => void;

const stubStripWidth = ({ stripWidth }: StripWidthParams) => {
  class StubObserver {
    private readonly callback: ObserverCallback;

    constructor(callback: ObserverCallback) {
      this.callback = callback;
    }

    observe(target: Element) {
      const width = target.hasAttribute('data-browser-strip') ? stripWidth : 2600;
      this.callback([{ target, contentRect: { width } }]);
    }

    unobserve() {
      return undefined;
    }

    disconnect() {
      return undefined;
    }
  }
  vi.stubGlobal('ResizeObserver', StubObserver);
};

const renderPane = async (): Promise<void> => {
  render(
    <ToastProvider>
      <BrowserPane sessionId={HERE_ID} onClose={() => undefined} />
    </ToastProvider>,
  );
  await screen.findByRole('navigation', { name: 'Browser tabs' });
};

const openList = async (): Promise<HTMLElement> => {
  await renderPane();
  fireEvent.click(await screen.findByRole('button', { name: 'All tabs, 3' }));
  return screen.findByRole('listbox', { name: 'Suggestions' });
};

const namesIn = ({ list }: ListParams): ReadonlyArray<string> =>
  within(list)
    .queryAllByRole('option')
    .map((option) => option.getAttribute('aria-label') ?? '');

describe('all tabs from the count button', () => {
  it('shows the count button only when another session has tabs', async () => {
    stored = [CHECKOUT, RATES];
    store.setState({ browserSessionTabs: { [HERE_ID]: [CHECKOUT, RATES], [OTHER_ID]: [] } });

    await renderPane();

    expect(screen.queryByRole('button', { name: /^All tabs/ })).toBeNull();
  });

  it('opens the command field in the no-words state with this session first', async () => {
    const list = await openList();

    expect(screen.getByRole('button', { name: 'All tabs, 3' }).textContent).toBe('All tabs (3)');
    expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('');
    expect(namesIn({ list })).toEqual(['Checkout', 'Tax rates']);
    within(list).getByRole('group', { name: 'This session' });
    const option = within(list).getByRole('option', { name: 'Tax rates' });
    expect(option.getAttribute('aria-description')).toBe('harborline.acme.dev');
  });

  it('groups the other sessions under their title when the filter is All', async () => {
    const list = await openList();

    fireEvent.click(screen.getByRole('tab', { name: 'All' }));

    expect(namesIn({ list })).toEqual(['Checkout', 'Tax rates', 'Payouts']);
    const groups = within(list)
      .getAllByRole('group')
      .map((group) => group.getAttribute('aria-label'));
    expect(groups).toEqual(['This session', OTHER_GOAL]);
  });

  it('defaults to All when this session has a single tab', async () => {
    stored = [CHECKOUT, PAYOUTS];
    store.setState({ browserSessionTabs: { [HERE_ID]: [CHECKOUT], [OTHER_ID]: [PAYOUTS] } });
    await renderPane();

    fireEvent.click(await screen.findByRole('button', { name: 'All tabs, 2' }));
    const list = await screen.findByRole('listbox', { name: 'Suggestions' });

    expect(namesIn({ list })).toEqual(['Checkout', 'Payouts']);
  });

  it('visits a tab of another session without leaving this one', async () => {
    const list = await openList();
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));

    fireEvent.mouseDown(within(list).getByRole('option', { name: 'Payouts' }));

    await waitFor(() =>
      expect(store.getState().browserVisitedTab[HERE_ID]).toEqual({
        ownerSessionId: OTHER_ID,
        tabId: PAYOUTS.id,
        ownerTitle: expect.any(String),
        end: null,
      }),
    );
    expect(store.getState().drawer?.sessionId).toBe(HERE_ID);
  });

  it('closes a tab of another session from its row and keeps the list open', async () => {
    const list = await openList();
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));

    fireEvent.click(within(list).getByRole('button', { name: 'Close Payouts' }));

    await waitFor(() => expect(store.getState().browserSessionTabs[OTHER_ID]).toEqual([]));
    expect(namesIn({ list: screen.getByRole('listbox', { name: 'Suggestions' }) })).toEqual([
      'Checkout',
      'Tax rates',
    ]);
  });

  it('switches the scope with the arrows while the combobox keeps focus', async () => {
    const list = await openList();
    const field = screen.getByRole('combobox');

    fireEvent.keyDown(field, { key: 'ArrowRight' });

    expect(screen.getByRole('tab', { name: 'All' }).getAttribute('aria-selected')).toBe('true');
    expect(namesIn({ list })).toContain('Payouts');
    fireEvent.keyDown(field, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'This session' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(namesIn({ list })).not.toContain('Payouts');
  });

  it('closes the highlighted tab on Shift Delete without leaving the combobox', async () => {
    await openList();
    const field = screen.getByRole('combobox');
    fireEvent.keyDown(field, { key: 'ArrowRight' });
    fireEvent.keyDown(field, { key: 'ArrowUp' });

    fireEvent.keyDown(field, { key: 'Delete', shiftKey: true });

    await waitFor(() => expect(store.getState().browserSessionTabs[OTHER_ID]).toEqual([]));
    screen.getByRole('listbox', { name: 'Suggestions' });
  });

  it('says the tab did not save when its owner could not close it', async () => {
    const list = await openList();
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    store.setState({ closeBrowserTab: vi.fn(async () => false) });

    fireEvent.click(within(list).getByRole('button', { name: 'Close Payouts' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe("The tab didn't save. Try again."),
    );
    expect(store.getState().browserSessionTabs[OTHER_ID]).toEqual([PAYOUTS]);
  });

  it('filters like the command field when words are typed', async () => {
    await openList();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'payouts' } });

    const list = await screen.findByRole('listbox', { name: 'Suggestions' });
    expect(namesIn({ list })).toContain('Payouts');
    expect(screen.queryByRole('tab', { name: 'All' })).toBeNull();
  });

  it('opens with the words of a showTab ask', async () => {
    await renderPane();

    act(() => store.getState().askBrowserTabList({ sessionId: HERE_ID, words: 'payouts' }));

    const list = await screen.findByRole('listbox', { name: 'Suggestions' });
    expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('payouts');
    expect(namesIn({ list })).toContain('Payouts');
    expect(store.getState().browserTabListAsks[HERE_ID]).toBeUndefined();
  });

  it('keeps the words of a showTab ask that arrives before an empty pane mounts', async () => {
    stored = [PAYOUTS];
    store.setState({
      browserSessionTabs: { [HERE_ID]: [], [OTHER_ID]: [PAYOUTS] },
      browserActiveTab: { [HERE_ID]: null, [OTHER_ID]: PAYOUTS.id },
    });
    store.getState().askBrowserTabList({ sessionId: HERE_ID, words: 'payouts' });

    render(
      <ToastProvider>
        <BrowserPane sessionId={HERE_ID} onClose={() => undefined} />
      </ToastProvider>,
    );

    const list = await screen.findByRole('listbox', { name: 'Suggestions' });
    expect(screen.getByRole<HTMLInputElement>('combobox').value).toBe('payouts');
    expect(namesIn({ list })).toEqual(['Payouts']);
  });
});

describe('the strip makes room for the count button', () => {
  const OWN_TABS_PX = 2 * 122 + 28 + 30;

  it('keeps every own tab when the count button fits beside them', async () => {
    stubStripWidth({ stripWidth: OWN_TABS_PX + ALL_TABS_BUTTON_PX });

    await renderPane();

    expect(document.querySelectorAll('[data-browser-tab]')).toHaveLength(2);
  });

  it('drops the last tab one pixel short, so the count button is never clipped', async () => {
    stubStripWidth({ stripWidth: OWN_TABS_PX + ALL_TABS_BUTTON_PX - 1 });

    await renderPane();

    expect(document.querySelectorAll('[data-browser-tab]')).toHaveLength(1);
    screen.getByRole('button', { name: 'All tabs, 3' });
  });
});

describe('all tabs on a pane with no tab', () => {
  it('opens the list at once, with the field focused after the button took the focus', async () => {
    stored = [PAYOUTS];
    store.setState({
      browserSessionTabs: { [HERE_ID]: [], [OTHER_ID]: [PAYOUTS] },
      browserActiveTab: { [HERE_ID]: null, [OTHER_ID]: PAYOUTS.id },
    });
    await renderPane();
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'All tabs, 1' }));

    const list = await screen.findByRole('listbox', { name: 'Suggestions' });
    expect(namesIn({ list })).toEqual(['Payouts']);
    expect(document.activeElement).toBe(screen.getByRole('combobox'));
  });

  it('opens the list from the command while a new tab draft is open', async () => {
    await renderPane();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'New tab' }));

    await user.click(await screen.findByRole('button', { name: 'All tabs, 3' }));

    await screen.findByRole('listbox', { name: 'Suggestions' });
    expect(document.activeElement).toBe(screen.getByRole('combobox'));
  });
});
