// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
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
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { rightClick } from '../../../../test/rightClickRow';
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
const SESSION_ID = nextSessionId();
const TITLES = ['Checkout', 'Tax rates', 'Ledger entries'];

type IndexParams = {
  readonly index: number;
};

type CommandParams = {
  readonly command: string;
};

type TabArgs = {
  readonly args: { readonly tabId: string };
};

let store: StoryStore;
let live: ReadonlyArray<BrowserTabFacts> = [];

const rowOf = ({ index }: IndexParams): BrowserTab => ({
  id: `row-${index}`,
  sessionId: SESSION_ID,
  projectId: null,
  url: `http://localhost:5173/page-${index}`,
  title: TITLES[index] ?? 'Harborline',
  position: index,
  createdAt: 1,
  updatedAt: 1,
});

const factsOf = ({ index }: IndexParams): BrowserTabFacts => ({
  id: `live-${index}`,
  sessionId: SESSION_ID,
  url: `http://localhost:5173/page-${index}`,
  title: TITLES[index] ?? 'Harborline',
  state: 'live',
  isShown: index === 0,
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
  const rows = TITLES.map((_, index) => rowOf({ index }));
  live = TITLES.map((_, index) => factsOf({ index }));
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
    browserSessionTabs: { [SESSION_ID]: rows },
    browserActiveTab: { [SESSION_ID]: 'row-0' },
    browserShownPin: { [SESSION_ID]: null },
    browserLiveTabs: {
      [SESSION_ID]: Object.fromEntries(rows.map((row, index) => [row.id, `live-${index}`])),
    },
  });
  stubStoryInvoke({
    browser_tab_rows_list: () => rows,
    browser_workspace_tab_rows_list: () => rows,
    browser_tab_list: () => live,
    browser_visits_list: [],
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
    browser_tab_place: null,
    browser_tab_show: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_hide: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_row_delete: null,
    browser_tab_close: ({ args }: TabArgs) => {
      live = live.filter((facts) => facts.id !== args.tabId);
      return null;
    },
  });
});

afterEach(cleanup);

type ChipParams = {
  readonly tabs: HTMLElement;
  readonly name: string;
};

const chipOf = ({ tabs, name }: ChipParams): HTMLElement => {
  const chip = within(tabs)
    .getByRole('button', { name })
    .closest<HTMLElement>('[data-browser-tab]');
  if (chip === null) {
    throw new Error('The tab has no chip.');
  }
  return chip;
};

const renderTabs = async (): Promise<HTMLElement> => {
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  return screen.findByRole('navigation', { name: 'Browser tabs' });
};

describe('closing a browser tab from the strip', () => {
  it('closes a background tab on its own button without showing it first', async () => {
    const tabs = await renderTabs();
    const showsBefore = callsOf({ command: 'browser_tab_show' }).length;

    fireEvent.click(within(tabs).getByRole('button', { name: 'Close Tax rates' }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(1));
    expect(callsOf({ command: 'browser_tab_close' })[0]?.[1]).toEqual({
      args: { tabId: 'live-1' },
    });
    expect(callsOf({ command: 'browser_tab_show' })).toHaveLength(showsBefore);
    expect(store.getState().browserActiveTab[SESSION_ID]).toBe('row-0');
    await waitFor(() =>
      expect(within(tabs).queryByRole('button', { name: 'Tax rates' })).toBeNull(),
    );
    within(tabs).getByRole('button', { name: 'Ledger entries' });
  });

  it('closes a tab on a middle click and leaves the shown tab alone', async () => {
    const tabs = await renderTabs();
    const chip = within(tabs)
      .getByRole('button', { name: 'Ledger entries' })
      .closest('[data-browser-tab]');
    if (chip === null) {
      throw new Error('The tab has no chip.');
    }

    fireEvent(chip, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(1));
    expect(callsOf({ command: 'browser_tab_close' })[0]?.[1]).toEqual({
      args: { tabId: 'live-2' },
    });
    expect(store.getState().browserActiveTab[SESSION_ID]).toBe('row-0');
  });

  it('closes a tab on a middle release when no auxclick follows', async () => {
    const tabs = await renderTabs();
    const chip = chipOf({ tabs, name: 'Ledger entries' });

    fireEvent.mouseDown(chip, { button: 1 });
    fireEvent.mouseUp(chip, { button: 1 });

    await waitFor(() => expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(1));
  });

  it('closes once when a middle release is followed by its auxclick', async () => {
    const tabs = await renderTabs();
    const chip = chipOf({ tabs, name: 'Ledger entries' });

    fireEvent.mouseDown(chip, { button: 1 });
    fireEvent.mouseUp(chip, { button: 1 });
    fireEvent(chip, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(1));
    await act(async () => undefined);
    expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(1);
  });

  it('keeps a primary click on the title as a select, never a close', async () => {
    const tabs = await renderTabs();

    fireEvent.click(within(tabs).getByRole('button', { name: 'Tax rates' }));

    expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(0);
    expect(store.getState().browserActiveTab[SESSION_ID]).toBe('row-1');
  });

  it('moves the focus between the tabs with the arrow keys', async () => {
    const tabs = await renderTabs();
    const first = within(tabs).getByRole('button', { name: 'Checkout' });
    const second = within(tabs).getByRole('button', { name: 'Tax rates' });
    first.focus();

    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: 'ArrowLeft' });

    expect(document.activeElement).toBe(first);
  });

  it('closes a background tab from its right click menu, beside the same send row as the page menu', async () => {
    const tabs = await renderTabs();

    rightClick({ target: chipOf({ tabs, name: 'Tax rates' }) });
    const menu = await screen.findByRole('menu');
    within(menu).getByRole('menuitem', { name: /^Add to message/ });
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Close tab' }));

    await waitFor(() => expect(callsOf({ command: 'browser_tab_close' })).toHaveLength(1));
    expect(callsOf({ command: 'browser_tab_close' })[0]?.[1]).toEqual({
      args: { tabId: 'live-1' },
    });
  });
});
