// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { nextProjectId, nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import { mountFixture } from '../../../../__tests__/helpers/actionFixtures';
import {
  buildStoryProject,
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

type SeedParams = CountParams & {
  readonly pins?: ReadonlyArray<BrowserTab>;
};

type OwnerKindArgs = {
  readonly args: { readonly owner: { readonly kind: string } };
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

const seedTabs = ({ count, pins = [] }: SeedParams) => {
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
    browser_tab_rows_list: ({ args }: OwnerKindArgs) =>
      args.owner.kind === 'project' ? pins : rows,
    browser_workspace_tab_rows_list: () => [...rows, ...pins],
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

const rowOfStrip = (): HTMLElement => {
  const row = document.querySelector<HTMLElement>('[data-browser-row]');
  if (row === null) {
    throw new Error('The browser row is missing.');
  }
  return row;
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
  Array.from(strip.querySelectorAll<HTMLElement>('[data-browser-tab]'));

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

describe('the browser tabs fit the head, then leave for the count', () => {
  it('shows one tab with its title and its close, and the address in the row', async () => {
    const strip = await renderStrip({ count: 1, stripWidth: 200 });

    const chips = chipsOf({ strip });
    expect(chips).toHaveLength(1);
    expect(chips[0]?.getAttribute('data-browser-tab')).toBe('active');
    within(strip).getByText('Harborline 0');
    within(strip).getByRole('button', { name: 'Close Harborline 0' });
    within(rowOfStrip()).getByRole('button', { name: /^Edit address, Harborline 0/ });
  });

  it('shows every tab with its title while they all fit, with no count', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 800 });

    const chips = chipsOf({ strip });
    expect(chips).toHaveLength(5);
    for (const chip of chips) {
      expect(chip.getAttribute('data-browser-tab-form')).toBe('title');
      expect(chip.querySelector('.truncate')).not.toBeNull();
    }
    expect(document.querySelector('[data-browser-more]')).toBeNull();
  });

  it('shows no tab as a letter alone at 576px with six tabs', async () => {
    const strip = await renderStrip({ count: 6, stripWidth: 576 });

    const chips = chipsOf({ strip });
    expect(chips.length).toBeGreaterThan(0);
    expect(chips.length).toBeLessThan(6);
    for (const chip of chips) {
      expect(chip.getAttribute('data-browser-tab-form')).toBe('title');
      expect(chip.querySelector('.truncate')?.textContent ?? '').not.toBe('');
      expect(chip.className.split(/\s+/)).toEqual(
        expect.arrayContaining([
          chip.getAttribute('data-browser-tab') === 'active' ? 'min-w-37' : 'min-w-30',
        ]),
      );
    }
    const hidden = 6 - chips.length;
    screen.getByRole('button', { name: `${hidden} more tabs` });
  });

  it('sends the pins that do not fit to the count menu, so every pin stays reachable', async () => {
    const project = buildStoryProject({
      id: nextProjectId(),
      workspaceId: WORKSPACE_ID,
      name: 'payments-api',
      rootPath: '/work/payments-api',
    });
    const pins = Array.from({ length: 12 }, (_, index): BrowserTab => ({
      ...rowOf({ index: 20 + index }),
      id: `pin-${index}`,
      sessionId: null,
      projectId: project.id,
    }));
    stubStrip({ stripWidth: 400 });
    seedTabs({ count: 2, pins });
    store.setState({
      projects: [project],
      sessionProjectMounts: {
        [SESSION_ID]: [mountFixture({ sessionId: SESSION_ID, projectId: project.id })],
      },
      browserProjectPins: { [project.id]: pins },
    });
    render(
      <ToastProvider>
        <BrowserPane sessionId={SESSION_ID} onClose={() => undefined} />
      </ToastProvider>,
    );
    const strip = await screen.findByRole('navigation', { name: 'Browser tabs' });

    const shownPins = strip.querySelectorAll('[data-browser-group="pins"] [data-browser-tab]');
    expect(shownPins.length).toBeGreaterThan(0);
    expect(shownPins.length).toBeLessThan(12);
    fireEvent.click(screen.getByRole('button', { name: /^\d+ more tabs$/ }));
    const list = screen.getByRole('dialog', { name: 'More tabs' });
    within(list).getByRole('button', { name: titleOf({ index: 31 }) });
  });

  it('keeps the shown tab in the strip and lists the others in the count menu', async () => {
    const strip = await renderStrip({ count: 15, stripWidth: 300 });

    expect(chipsOf({ strip })).toHaveLength(1);
    within(strip).getByText('Harborline 0');
    fireEvent.click(screen.getByRole('button', { name: '14 more tabs' }));

    const list = screen.getByRole('dialog', { name: 'More tabs' });
    expect(within(list).getAllByRole('button')).toHaveLength(14);
    within(list).getByRole('button', { name: titleOf({ index: 14 }) });
  });

  it('shows the tab picked in the count menu', async () => {
    await renderStrip({ count: 15, stripWidth: 300 });

    fireEvent.click(screen.getByRole('button', { name: '14 more tabs' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'More tabs' })).getByRole('button', {
        name: titleOf({ index: 3 }),
      }),
    );

    expect(store.getState().browserActiveTab[SESSION_ID]).toBe('row-3');
  });

  it('grows the count when the head gets narrower', async () => {
    await renderStrip({ count: 6, stripWidth: 560 });
    const countOf = () => {
      const label = screen.getByRole('button', { name: /more tabs$/ }).getAttribute('aria-label');
      return Number.parseInt(label ?? '0', 10);
    };
    const wide = countOf();
    cleanup();
    await renderStrip({ count: 6, stripWidth: 400 });

    expect(countOf()).toBeGreaterThan(wide);
  });

  it('lists no tab in the page menu at any width', async () => {
    const strip = await renderStrip({ count: 15, stripWidth: 300 });
    const row = rowOfStrip();

    fireEvent.click(within(row).getByRole('button', { name: 'Page menu' }));

    const menu = screen.getByRole('menu', { name: 'Page menu' });
    expect(within(menu).queryByRole('group', { name: 'Tabs' })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: /Harborline 1$/ })).toBeNull();
    expect(strip.isConnected).toBe(true);
  });

  it('selects a tab of the strip with a click', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 800 });

    fireEvent.click(within(strip).getByRole('button', { name: titleOf({ index: 2 }) }));

    expect(store.getState().browserActiveTab[SESSION_ID]).toBe('row-2');
  });

  it('keeps the tabs as they are while the address is edited', async () => {
    const strip = await renderStrip({ count: 5, stripWidth: 800 });

    fireEvent.click(within(rowOfStrip()).getByRole('button', { name: /^Edit address/ }));

    within(rowOfStrip()).getByRole('combobox', { name: 'Address or search' });
    expect(chipsOf({ strip })).toHaveLength(5);
  });
});
