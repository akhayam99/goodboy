// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { MonitorSnapshot } from '@goodboy/core/monitoring';
import { aProject } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { MonitoringPage } from './MonitoringPage';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const TAKEN_AT = 1_800_000_000_000;

type ListenerParams = {
  readonly pid: number;
  readonly name: string;
};

const processOf = ({ pid, name }: ListenerParams) => ({
  pid,
  ppid: 1,
  pgid: pid,
  name,
  cwd: '/Users/dev',
  startedAt: TAKEN_AT - 600_000,
  cpuPercent: 0.4,
  rssBytes: 90 * 1024 * 1024,
  uid: 501,
  argsMasked: name,
});

const SNAPSHOT: MonitorSnapshot = {
  listeners: [
    { port: 3000, address: '127.0.0.1', protocol: 'tcp', pid: 5100 },
    { port: 7000, address: '127.0.0.1', protocol: 'tcp', pid: 5200 },
  ],
  processes: [processOf({ pid: 5100, name: 'vite' }), processOf({ pid: 5200, name: 'airplay' })],
  takenAt: TAKEN_AT,
  isPlatformSupported: true,
};

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
  stubStoryInvoke({
    monitor_snapshot: SNAPSHOT,
    process_ledger_list: [],
    monitor_watched_ports: [],
  });
  await store.getState().pinPort({ port: 9000, description: 'Mock API' });
  await store.getState().hidePort({ port: 7000, source: 'listening' });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const portRows = (port: number): ReadonlyArray<Element> => [
  ...document.querySelectorAll(`[data-port-row="${port}"]`),
];

const ready = async (): Promise<void> => {
  render(
    <ObjectMenuProvider>
      <MonitoringPage />
    </ObjectMenuProvider>,
  );
  await waitFor(
    () => expect(screen.getAllByRole('button', { name: /^\d+ free/ }).length).toBeGreaterThan(0),
    { timeout: 4000 },
  );
  for (const fold of screen.getAllByRole('button', { name: /^\d+ free/ })) {
    fireEvent.click(fold);
  }
  await waitFor(() => expect(portRows(9000)).toHaveLength(1));
};

type PortParams = {
  readonly port: number;
};

const openMenu = ({ port }: PortParams): HTMLElement => {
  fireEvent.click(screen.getByRole('button', { name: `Actions for :${port}` }));
  return screen.getByRole('menu', { name: `Actions for :${port}` });
};

const openListening = (): void => {
  fireEvent.click(screen.getByRole('button', { name: /^Listening on this Mac/ }));
};

describe('pinning and hiding a port that listens on this Mac', () => {
  it('pins the row with an empty description and keeps one row for it', async () => {
    await ready();
    openListening();

    fireEvent.click(within(openMenu({ port: 3000 })).getByRole('menuitem', { name: 'Pin' }));

    await waitFor(() =>
      expect(store.getState().monitorPinned).toContainEqual({ port: 3000, description: '' }),
    );
    await waitFor(() => expect(portRows(3000)).toHaveLength(1));
    expect(screen.getByText('1 hidden')).toBeDefined();
  });

  it('hides the row at once, counts it in the footer and brings it back from Undo', async () => {
    await ready();
    openListening();
    expect(screen.getByText('1 hidden')).toBeDefined();

    fireEvent.click(within(openMenu({ port: 3000 })).getByRole('menuitem', { name: 'Hide' }));
    await waitFor(() => expect(portRows(3000)).toHaveLength(0));
    expect(screen.getByText('2 hidden')).toBeDefined();
    expect(store.getState().monitorHidden).toContainEqual({ port: 3000, source: 'listening' });

    await act(() => store.getState().undoLastOperation({}));
    await waitFor(() => expect(portRows(3000)).toHaveLength(1));
    expect(screen.getByText('1 hidden')).toBeDefined();
  });

  it('shows every hidden port again from the footer', async () => {
    await ready();
    openListening();

    fireEvent.click(screen.getByRole('button', { name: 'Show hidden ports' }));

    await waitFor(() => expect(portRows(7000)).toHaveLength(1));
    expect(screen.queryByText(/ hidden$/)).toBeNull();
  });
});

describe('a pinned port', () => {
  it('offers Edit description and Unpin in its menu', async () => {
    await ready();

    const menu = openMenu({ port: 9000 });

    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Edit description', 'Unpin']);
  });

  it('saves a new description on Enter and drops the draft on Escape', async () => {
    await ready();
    fireEvent.click(
      within(openMenu({ port: 9000 })).getByRole('menuitem', { name: 'Edit description' }),
    );
    const input = screen.getByRole('textbox', { name: 'Description for :9000' });
    expect(input).toHaveProperty('value', 'Mock API');
    fireEvent.change(input, { target: { value: 'Mock API v2' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(screen.getByText('Mock API v2')).toBeDefined());
    expect(store.getState().monitorPinned).toContainEqual({
      port: 9000,
      description: 'Mock API v2',
    });

    fireEvent.click(
      within(openMenu({ port: 9000 })).getByRole('menuitem', { name: 'Edit description' }),
    );
    const again = screen.getByRole('textbox', { name: 'Description for :9000' });
    fireEvent.change(again, { target: { value: 'Discarded' } });
    fireEvent.keyDown(again, { key: 'Escape' });

    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: 'Description for :9000' })).toBeNull(),
    );
    expect(screen.getByText('Mock API v2')).toBeDefined();
  });

  it('keeps the editor and the draft when the write fails, and saves on the retry', async () => {
    await ready();
    const realPinPort = store.getState().pinPort;
    store.setState({ pinPort: vi.fn(async () => false) });
    fireEvent.click(
      within(openMenu({ port: 9000 })).getByRole('menuitem', { name: 'Edit description' }),
    );
    const input = screen.getByRole('textbox', { name: 'Description for :9000' });

    fireEvent.change(input, { target: { value: 'Mock API v3' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain("Couldn't save"));
    const stillOpen = screen.getByRole('textbox', { name: 'Description for :9000' });
    expect(stillOpen).toHaveProperty('value', 'Mock API v3');
    expect(store.getState().monitorPinned).toContainEqual({ port: 9000, description: 'Mock API' });

    act(() => store.setState({ pinPort: realPinPort }));
    fireEvent.keyDown(stillOpen, { key: 'Enter' });

    await waitFor(() => expect(screen.getByText('Mock API v3')).toBeDefined());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('unpins at once and Undo pins it back with its description', async () => {
    await ready();

    fireEvent.click(within(openMenu({ port: 9000 })).getByRole('menuitem', { name: 'Unpin' }));
    await waitFor(() => expect(portRows(9000)).toHaveLength(0));
    expect(store.getState().monitorPinned).toEqual([]);

    await act(() => store.getState().undoLastOperation({}));
    await waitFor(() => expect(portRows(9000)).toHaveLength(1));
    expect(screen.getByText('Mock API')).toBeDefined();
  });
});

describe('pinning and hiding a port a workspace script declares', () => {
  const blog = aProject({ name: 'blog', rootPath: '/Users/dev/blog' });

  const readyWithWorkspace = async (): Promise<void> => {
    stubStoryInvoke({
      monitor_snapshot: SNAPSHOT,
      process_ledger_list: [],
      monitor_watched_ports: [{ port: 5002, label: 'blog', source: 'vite', relDir: '' }],
    });
    store.setState({ projects: [blog] });
    await ready();
    const region = await screen.findByRole('region', { name: 'From workspace' });
    if (portRows(5002).length === 0) {
      for (const fold of within(region).queryAllByRole('button', { name: /^\d+ free/ })) {
        fireEvent.click(fold);
      }
    }
    await waitFor(() => expect(portRows(5002)).toHaveLength(1));
  };

  it('offers exactly Pin and Hide', async () => {
    await readyWithWorkspace();

    expect(
      within(openMenu({ port: 5002 }))
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Pin', 'Hide']);
  });

  it('pins the port with its script name and moves it out of From workspace', async () => {
    await readyWithWorkspace();

    fireEvent.click(within(openMenu({ port: 5002 })).getByRole('menuitem', { name: 'Pin' }));

    await waitFor(() =>
      expect(store.getState().monitorPinned).toContainEqual({ port: 5002, description: 'blog' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'From workspace' })).toBeNull(),
    );
    expect(portRows(5002)).toHaveLength(1);
  });

  it('hides the port at once and Undo brings it back', async () => {
    await readyWithWorkspace();

    fireEvent.click(within(openMenu({ port: 5002 })).getByRole('menuitem', { name: 'Hide' }));
    await waitFor(() => expect(portRows(5002)).toHaveLength(0));
    expect(store.getState().monitorHidden).toContainEqual({ port: 5002, source: 'workspace' });
    expect(screen.getByText('2 hidden')).toBeDefined();

    await act(() => store.getState().undoLastOperation({}));
    await waitFor(() => expect(portRows(5002)).toHaveLength(1));
    expect(screen.getByText('1 hidden')).toBeDefined();
  });
});
