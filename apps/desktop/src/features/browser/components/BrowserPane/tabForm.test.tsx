// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
const NAMES = ['Harborline', 'Northwind', 'Acme', 'Cascadia', 'ledger-core', 'notify-relay'];

type CountParams = {
  readonly count: number;
};

type IndexParams = {
  readonly index: number;
};

type WidthParams = {
  readonly stripWidth: number;
};

type ObserverCallback = (
  entries: ReadonlyArray<{ readonly target: Element; readonly contentRect: { width: number } }>,
) => void;

let store: StoryStore;

const titleOf = ({ index }: IndexParams): string => `${NAMES[index % NAMES.length]} ${index}`;

const rowOf = ({ index }: IndexParams): BrowserTab => ({
  id: `row-${index}`,
  sessionId: SESSION_ID,
  projectId: null,
  url: `http://localhost:5173/page-${index}`,
  title: titleOf({ index }),
  position: index,
  createdAt: 1,
  updatedAt: 1,
});

const factsOf = ({ index }: IndexParams): BrowserTabFacts => ({
  id: `live-${index}`,
  sessionId: SESSION_ID,
  url: `http://localhost:5173/page-${index}`,
  title: titleOf({ index }),
  state: 'live',
  isShown: index === 0,
  hiddenSinceMs: null,
  openerId: null,
  isPasskeyBlocked: false,
});

const stubStrip = ({ stripWidth }: WidthParams) => {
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

const seedTabs = ({ count }: CountParams) => {
  const indexes = Array.from({ length: count }, (_, index) => index);
  const rows = indexes.map((index) => rowOf({ index }));
  const live = indexes.map((index) => factsOf({ index }));
  store.setState({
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
    browser_tab_show: () => live[0],
    browser_tab_hide: () => live[0],
  });
};

const renderStrip = async ({ count, stripWidth }: CountParams & WidthParams) => {
  stubStrip({ stripWidth });
  seedTabs({ count });
  render(
    <ToastProvider>
      <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
    </ToastProvider>,
  );
  return screen.findByRole('navigation', { name: 'Browser tabs' });
};

const chipsOf = ({ strip }: { readonly strip: HTMLElement }): ReadonlyArray<HTMLElement> =>
  Array.from(strip.querySelectorAll<HTMLElement>('[data-browser-tab="tab"]'));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: WORKSPACE_ID,
    sessions: [buildStorySession({ id: SESSION_ID, workspaceId: WORKSPACE_ID })],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('the browser tabs collapse by the width of the strip', () => {
  it('keeps one tab as the address alone at any width', async () => {
    const strip = await renderStrip({ count: 1, stripWidth: 200 });

    expect(chipsOf({ strip })).toHaveLength(0);
    within(strip).getByRole('button', { name: /^Edit address, Harborline 0/ });
  });

  it('shows every tab with its title while they all fit', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 700 });

    const chips = chipsOf({ strip });
    expect(chips).toHaveLength(4);
    for (const chip of chips) {
      expect(chip.getAttribute('data-browser-tab-form')).toBe('title');
      expect(chip.textContent).not.toBe('');
    }
    expect(document.querySelector('[data-browser-strip]')?.getAttribute('data-browser-strip')).toBe(
      'titles',
    );
  });

  it('collapses each tab to its icon, named by tooltip and label, when titles do not fit', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 400 });

    const chips = chipsOf({ strip });
    expect(chips).toHaveLength(4);
    chips.forEach((chip, index) => {
      const name = titleOf({ index: index + 1 });
      expect(chip.getAttribute('data-browser-tab-form')).toBe('icon');
      expect(chip.textContent).not.toContain(name);
      expect(chip.querySelector('.truncate')).toBeNull();
      expect(chip.className.split(/\s+/)).toEqual(
        expect.arrayContaining(['w-7', 'h-7', 'shrink-0']),
      );
      within(chip).getByRole('button', { name });
    });
    within(strip).getByText('Harborline 0');
    expect(document.querySelector('[data-browser-strip]')?.getAttribute('data-browser-strip')).toBe(
      'icons',
    );
  });

  it('keeps all fifteen tabs in a strip that scrolls when even icons do not fit', async () => {
    const strip = await renderStrip({ count: 15, stripWidth: 300 });

    const chips = chipsOf({ strip });
    expect(chips).toHaveLength(14);
    for (const chip of chips) {
      expect(chip.getAttribute('data-browser-tab-form')).toBe('icon');
      expect(chip.className.split(/\s+/)).toContain('shrink-0');
    }
    expect(document.querySelector('[data-browser-strip]')?.getAttribute('data-browser-strip')).toBe(
      'scroll',
    );
    expect(strip.closest('.overflow-x-auto')).not.toBeNull();
  });

  it('lists no tab in the page menu at any width', async () => {
    const strip = await renderStrip({ count: 15, stripWidth: 300 });
    const row = strip.closest<HTMLElement>('[data-browser-row]');
    if (row === null) {
      throw new Error('The strip is outside the browser row.');
    }

    fireEvent.click(within(row).getByRole('button', { name: 'Page menu' }));

    const menu = screen.getByRole('menu', { name: 'Page menu' });
    expect(within(menu).queryByRole('group', { name: 'Tabs' })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: /Harborline 1$/ })).toBeNull();
  });

  it('names a collapsed tab in a tooltip on hover', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 400 });
    const name = titleOf({ index: 1 });

    await userEvent.setup().hover(within(strip).getByRole('button', { name }));

    expect(await screen.findByRole('tooltip')).toHaveProperty('textContent', name);
  });

  it('selects a collapsed tab from its icon', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 400 });

    fireEvent.click(within(strip).getByRole('button', { name: titleOf({ index: 2 }) }));

    expect(store.getState().browserActiveTab[SESSION_ID]).toBe('row-2');
  });

  it('pushes the tabs to icons while the address is edited and gives the room back after', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 570 });
    const formOf = () =>
      document.querySelector('[data-browser-strip]')?.getAttribute('data-browser-strip');

    expect(formOf()).toBe('titles');
    fireEvent.click(within(strip).getByRole('button', { name: /^Edit address, Harborline 0/ }));

    const field = within(strip).getByRole('combobox', { name: 'Address or search' });
    expect(formOf()).toBe('icons');
    expect(chipsOf({ strip })[0]?.getAttribute('data-browser-tab-form')).toBe('icon');
    fireEvent.blur(field);

    expect(formOf()).toBe('titles');
    expect(chipsOf({ strip })[0]?.getAttribute('data-browser-tab-form')).toBe('title');
  });

  it('eases the width of a tab only when motion is allowed', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 700 });

    const classes = chipsOf({ strip })[0]?.className ?? '';
    expect(classes).toContain('motion-safe:transition-[flex-basis,width');
    expect(classes).not.toMatch(/(^|\s)transition-/);
  });
});
