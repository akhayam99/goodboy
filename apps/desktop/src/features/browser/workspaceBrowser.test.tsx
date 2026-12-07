// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStorySession,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import type { BrowserTab, TabOwner } from '../../store/slices/browser/types';
import { selectBrowserTabCount } from '../../store/slices/browser/selectBrowserTabCount';
import { workspaceBrowserScope } from '../../store/slices/browser/workspaceBrowserScope';
import { ToastProvider } from '../../shared/components/Toast';
import type { BrowserTabFacts } from './types';
import { BrowserPane } from './components/BrowserPane';
import { WorkspaceBrowserDock } from './components/WorkspaceBrowserDock';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = nextWorkspaceId();
const NORTHWIND = nextWorkspaceId();
const CHECKOUT = nextSessionId();
const HARBORLINE_SCOPE = workspaceBrowserScope({ workspaceId: HARBORLINE });
const NORTHWIND_SCOPE = workspaceBrowserScope({ workspaceId: NORTHWIND });
const WAIT = { timeout: 8_000 };

type OpenArgs = {
  readonly args: {
    readonly sessionId: SessionId;
    readonly workspaceId: WorkspaceId;
    readonly url: string;
  };
};
type TabArgs = { readonly args: { readonly tabId: string } };
type SaveArgs = {
  readonly args: {
    readonly id: string;
    readonly owner: TabOwner;
    readonly url: string;
    readonly title: string;
  };
};
type OwnerArgs = { readonly args: { readonly owner: TabOwner } };
type WorkspaceArgs = { readonly args: { readonly workspaceId: WorkspaceId } };
type DeleteArgs = { readonly args: { readonly id: string } };
type TypeParams = { readonly text: string };
type CommandParams = { readonly command: string };
type PayloadParams = { readonly payload: unknown };
type OwnedParams = { readonly owner: TabOwner; readonly row: BrowserTab };
type ScopeParams = { readonly scope: SessionId };

let store: StoryStore;
let rows: BrowserTab[];
let live: BrowserTabFacts[];
let opened: number;

const isOwnedBy = ({ owner, row }: OwnedParams): boolean => {
  if (owner.kind === 'session') {
    return row.sessionId === owner.sessionId;
  }
  if (owner.kind === 'project') {
    return row.projectId === owner.projectId;
  }
  return row.workspaceId === owner.workspaceId;
};

const rowOf = ({ args }: SaveArgs): BrowserTab => ({
  id: args.id,
  sessionId: args.owner.kind === 'session' ? args.owner.sessionId : null,
  projectId: args.owner.kind === 'project' ? args.owner.projectId : null,
  workspaceId: args.owner.kind === 'workspace' ? args.owner.workspaceId : null,
  url: args.url,
  title: args.title,
  position: rows.filter((row) => isOwnedBy({ owner: args.owner, row })).length,
  createdAt: 1,
  updatedAt: 1,
});

const workspaceRowsOf = ({ args }: WorkspaceArgs): ReadonlyArray<BrowserTab> =>
  rows.filter(
    (row) =>
      row.workspaceId === args.workspaceId ||
      (row.sessionId !== null &&
        store
          .getState()
          .sessions.some(
            (session) => session.id === row.sessionId && session.workspaceId === args.workspaceId,
          )),
  );

const stubHost = () => {
  stubStoryInvoke({
    browser_tab_rows_list: ({ args }: OwnerArgs) =>
      rows.filter((row) => isOwnedBy({ owner: args.owner, row })),
    browser_workspace_tab_rows_list: workspaceRowsOf,
    browser_tab_row_save: ({ args }: SaveArgs) => {
      const known = rows.find((row) => row.id === args.id);
      if (known !== undefined && !isOwnedBy({ owner: args.owner, row: known })) {
        throw { kind: 'refused', message: 'tab-row-owner' };
      }
      const row = known === undefined ? rowOf({ args }) : { ...known, url: args.url };
      rows = [...rows.filter((existing) => existing.id !== row.id), row];
      return row;
    },
    browser_tab_row_delete: ({ args }: DeleteArgs) => {
      rows = rows.filter((row) => row.id !== args.id);
      return null;
    },
    browser_tab_open: ({ args }: OpenArgs) => {
      opened += 1;
      const facts: BrowserTabFacts = {
        id: `live-${opened}`,
        sessionId: args.sessionId,
        url: args.url,
        title: '',
        state: 'live',
        isShown: false,
        hiddenSinceMs: null,
        openerId: null,
        isPasskeyBlocked: false,
      };
      live = [...live, facts];
      return facts;
    },
    browser_tab_list: () => live,
    browser_visits_list: [],
    browser_tab_trail: [],
    browser_profile_isolation: null,
    browser_history_state: null,
    browser_console_read: { doc: null, entries: [], watermark: 0, isHeard: false },
    browser_favicon: null,
    browser_tab_place: null,
    browser_tab_show: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_hide: ({ args }: TabArgs) => live.find((facts) => facts.id === args.tabId),
    browser_tab_close: ({ args }: TabArgs) => {
      live = live.filter((facts) => facts.id !== args.tabId);
      return null;
    },
  });
};

const argsOf = ({ payload }: PayloadParams): Readonly<Record<string, unknown>> => {
  const args: unknown =
    typeof payload === 'object' && payload !== null ? Reflect.get(payload, 'args') : null;
  return typeof args === 'object' && args !== null ? Object.fromEntries(Object.entries(args)) : {};
};

const callsOf = ({ command }: CommandParams) =>
  storySpies.tauriInvoke.mock.calls
    .filter(([name]) => name === command)
    .map(([, payload]) => argsOf({ payload }));

const typeAddress = async ({ text }: TypeParams) => {
  const field =
    screen.queryByRole('combobox', { name: 'Address or search' }) ??
    (() => {
      fireEvent.click(screen.getByRole('button', { name: /^Edit address/ }));
      return screen.getByRole('combobox', { name: 'Address or search' });
    })();
  fireEvent.change(field, { target: { value: text } });
  const form = field.closest('form');
  if (form === null) {
    throw new Error('The address field sits in no form.');
  }
  await act(async () => {
    fireEvent.submit(form);
  });
};

const tabUrlsOf = ({ scope }: ScopeParams): ReadonlyArray<string> =>
  (store.getState().browserSessionTabs[scope] ?? []).map((tab) => tab.url);

const renderWorkspaceDock = () =>
  render(
    <ToastProvider>
      <WorkspaceBrowserDock onClose={() => undefined} />
    </ToastProvider>,
  );

const renderSessionPane = () =>
  render(
    <ToastProvider>
      <BrowserPane sessionId={CHECKOUT} onClose={() => undefined} />
    </ToastProvider>,
  );

const openTwoWorkspaceTabs = async () => {
  renderWorkspaceDock();
  await screen.findByRole('button', { name: 'New tab' }, WAIT);
  await typeAddress({ text: 'northwind.example/orders' });
  await waitFor(() => expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toHaveLength(1), WAIT);
  fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
  await typeAddress({ text: 'acme.example/docs' });
  await waitFor(() => expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toHaveLength(2), WAIT);
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  rows = [];
  live = [];
  opened = 0;
  await resetStoryStore();
  store.setState({
    currentWorkspaceId: HARBORLINE,
    projects: [],
    sessions: [buildStorySession({ id: CHECKOUT, workspaceId: HARBORLINE })],
  });
  stubHost();
});

afterEach(() => {
  cleanup();
});

describe('the browser outside a session', () => {
  it('opens tabs on the Board that belong to the workspace, not to a session', async () => {
    await openTwoWorkspaceTabs();

    expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toEqual([
      'https://northwind.example/orders',
      'https://acme.example/docs',
    ]);
    expect(rows.map((row) => [row.workspaceId, row.sessionId])).toEqual([
      [HARBORLINE, null],
      [HARBORLINE, null],
    ]);
    expect(callsOf({ command: 'browser_tab_open' })).toEqual([
      expect.objectContaining({ sessionId: HARBORLINE_SCOPE, workspaceId: HARBORLINE }),
      expect.objectContaining({ sessionId: HARBORLINE_SCOPE, workspaceId: HARBORLINE }),
    ]);
    expect(selectBrowserTabCount({ state: store.getState(), workspaceId: HARBORLINE })).toBe(2);
  });

  it('shows the session its own tabs and brings the workspace tabs back after', async () => {
    await openTwoWorkspaceTabs();
    cleanup();

    renderSessionPane();
    await screen.findByText('No page open', undefined, WAIT);
    await typeAddress({ text: 'harborline.dev/checkout' });
    await waitFor(() => expect(tabUrlsOf({ scope: CHECKOUT })).toHaveLength(1), WAIT);
    expect(rows.find((row) => row.sessionId === CHECKOUT)?.workspaceId).toBeNull();
    cleanup();

    renderWorkspaceDock();

    await screen.findByRole('button', { name: /Edit address/ }, WAIT);
    expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toEqual([
      'https://northwind.example/orders',
      'https://acme.example/docs',
    ]);
    expect(tabUrlsOf({ scope: CHECKOUT })).toEqual(['https://harborline.dev/checkout']);
    expect(selectBrowserTabCount({ state: store.getState(), workspaceId: HARBORLINE })).toBe(3);
  });

  it('keeps a set of tabs per workspace', async () => {
    await openTwoWorkspaceTabs();
    cleanup();
    act(() => store.setState({ currentWorkspaceId: NORTHWIND }));

    renderWorkspaceDock();
    await screen.findByText('No page open', undefined, WAIT);
    await typeAddress({ text: 'cascadia.example' });
    await waitFor(() => expect(tabUrlsOf({ scope: NORTHWIND_SCOPE })).toHaveLength(1), WAIT);

    expect(tabUrlsOf({ scope: NORTHWIND_SCOPE })).toEqual(['https://cascadia.example/']);
    expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toHaveLength(2);
    expect(callsOf({ command: 'browser_tab_open' }).at(-1)).toEqual(
      expect.objectContaining({ sessionId: NORTHWIND_SCOPE, workspaceId: NORTHWIND }),
    );
  });

  it('reads the workspace tabs back after a restart', async () => {
    await openTwoWorkspaceTabs();
    cleanup();
    await resetStoryStore();
    store.setState({
      currentWorkspaceId: HARBORLINE,
      projects: [],
      sessions: [buildStorySession({ id: CHECKOUT, workspaceId: HARBORLINE })],
    });
    stubHost();

    await act(async () => {
      await store.getState().loadBrowserWorkspaceTabs({ workspaceId: HARBORLINE });
    });

    expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toEqual([
      'https://northwind.example/orders',
      'https://acme.example/docs',
    ]);
    expect(store.getState().browserActiveTab[HARBORLINE_SCOPE]).toBe('live-1');
  });

  it('keeps Select an element off, since no Lead takes a workspace tab', async () => {
    renderWorkspaceDock();
    await screen.findByRole('button', { name: 'New tab' }, WAIT);
    await typeAddress({ text: 'northwind.example/orders' });
    await waitFor(() => expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toHaveLength(1), WAIT);

    expect(screen.getByRole('button', { name: /Select an element/ })).toHaveProperty(
      'disabled',
      true,
    );
    expect(callsOf({ command: 'browser_pick' })).toEqual([]);
  });

  it('closes the new tab and keeps no row when the workspace row save fails', async () => {
    const handler = storySpies.tauriInvoke.getMockImplementation();
    storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
      if (name === 'browser_tab_row_save') {
        throw { kind: 'failed', message: 'tab-rows-failed' };
      }
      return handler?.(name, args);
    });
    renderWorkspaceDock();
    await screen.findByRole('button', { name: 'New tab' }, WAIT);

    await typeAddress({ text: 'northwind.example/orders' });

    await waitFor(
      () => expect(callsOf({ command: 'browser_tab_close' })).toEqual([{ tabId: 'live-1' }]),
      WAIT,
    );
    expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toEqual([]);
    expect(rows).toEqual([]);
  });

  it('drops a workspace load that answers after a tab opened in the workspace', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const handler = storySpies.tauriInvoke.getMockImplementation();
    storySpies.tauriInvoke.mockImplementation(async (name?: unknown, args?: unknown) => {
      if (name === 'browser_workspace_tab_rows_list') {
        const answer: unknown = await handler?.(name, args);
        await gate;
        return answer;
      }
      return handler?.(name, args);
    });
    const load = store.getState().loadBrowserWorkspaceTabs({ workspaceId: HARBORLINE });

    await act(async () => {
      await store.getState().openBrowserTab({
        sessionId: HARBORLINE_SCOPE,
        tabId: 'row-new',
        url: 'https://acme.example/',
        title: 'Acme',
      });
    });
    release();
    await act(async () => {
      await load;
    });

    expect(tabUrlsOf({ scope: HARBORLINE_SCOPE })).toEqual(['https://acme.example/']);
  });
});
