// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MonitorSnapshot } from '@goodboy/core/monitoring';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { StopResult } from '../../../../store/slices/monitoring/types';
import { NAMES } from '../../../../shared/utils/names';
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

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const TAKEN_AT = 1_800_000_000_000;

const EMPTY_SNAPSHOT: MonitorSnapshot = {
  listeners: [],
  processes: [],
  takenAt: TAKEN_AT,
  isPlatformSupported: true,
};

const NODE_SNAPSHOT: MonitorSnapshot = {
  listeners: [{ port: 5005, address: '127.0.0.1', protocol: 'tcp', pid: 4100 }],
  processes: [
    {
      pid: 4100,
      ppid: 1,
      pgid: 4100,
      name: 'node',
      cwd: '/mock/harborline/payments-api',
      startedAt: TAKEN_AT - 3_600_000,
      birthId: 'born-4100',
      cpuPercent: 1.2,
      rssBytes: 212 * 1024 * 1024,
      uid: 501,
      argsMasked: 'node server.js',
    },
  ],
  takenAt: TAKEN_AT,
  isPlatformSupported: true,
};

type StopAnswer = StopResult | Promise<StopResult>;

type StubParams = {
  readonly snapshot: MonitorSnapshot;
  readonly stop?: () => StopAnswer;
};

const stub = ({ snapshot, stop }: StubParams) => {
  stubStoryInvoke({
    monitor_snapshot: snapshot,
    process_ledger_list: [],
    monitor_watched_ports: [],
    ...(stop === undefined ? {} : { monitor_stop: stop }),
  });
};

const callsTo = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

beforeEach(async () => {
  await resetStoryStore();
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
  useAppStore.setState({ monitorPinned: [{ port: 5005, description: 'Ledger web' }] });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderPage = () =>
  render(
    <ObjectMenuProvider>
      <MonitoringPage />
    </ObjectMenuProvider>,
  );

const portRow = (port: number): HTMLElement => {
  const row = document.querySelector(`[data-port-row="${port}"]`);
  if (!(row instanceof HTMLElement)) {
    throw new Error(`no row for :${port}`);
  }
  return row;
};

const hasPortRow = (port: number): boolean =>
  document.querySelector(`[data-port-row="${port}"]`) !== null;

const readyRow = async (): Promise<HTMLElement> => {
  renderPage();
  await waitFor(() => expect(hasPortRow(5005)).toBe(true), { timeout: 4000 });
  return portRow(5005);
};

describe('the quiet row', () => {
  it('holds Stop and the menu in cells that show on hover and focus, not at rest', async () => {
    stub({ snapshot: NODE_SNAPSHOT });
    const row = await readyRow();

    expect(row.querySelectorAll('.row-actions')).toHaveLength(2);
    expect(within(row).getByRole('button', { name: 'Stop node' })).toBeDefined();
    expect(within(row).getByRole('button', { name: 'Actions for :5005' })).toBeDefined();
  });

  it('lists a pinned port nobody listens on as free, in the same rows', async () => {
    useAppStore.setState({
      monitorPinned: [
        { port: 5005, description: 'Ledger web' },
        { port: 9000, description: 'Mock API' },
      ],
    });
    stub({ snapshot: NODE_SNAPSHOT });
    renderPage();
    await waitFor(() => expect(hasPortRow(5005)).toBe(true), { timeout: 4000 });
    const pinned = screen.getByRole('region', { name: 'Pinned' });

    expect(pinned.querySelector('h2')?.textContent).toBe('Pinned');
    expect(within(portRow(9000)).getByText('Mock API free')).toBeDefined();
    expect(within(portRow(9000)).queryByRole('button', { name: /^Stop/ })).toBeNull();
  });

  it('opens the registry menu on right click, with Stop and Force stop in it', async () => {
    stub({ snapshot: NODE_SNAPSHOT });
    const row = await readyRow();

    fireEvent.contextMenu(row);
    const menu = await screen.findByRole('menu');

    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(
      expect.arrayContaining(['Open in browser', 'Edit description', 'Stop', 'Force stop']),
    );
  });
});

describe('the row keys', () => {
  it('J puts the focus on the first row and the slash finds the search', async () => {
    stub({ snapshot: NODE_SNAPSHOT });
    const row = await readyRow();
    const user = userEvent.setup();

    await user.keyboard('j');
    expect(row.contains(document.activeElement)).toBe(true);
    await user.keyboard('/');

    expect(document.activeElement).toBe(
      screen.getByRole('searchbox', { name: NAMES.searchMonitoring }),
    );
  });
});

describe('Stop from the row', () => {
  const stopNow = async (): Promise<void> => {
    fireEvent.click(await screen.findByRole('button', { name: 'Stop now' }));
  };

  it('waits five seconds, then stops by pid when Stop now is chosen', async () => {
    stub({ snapshot: NODE_SNAPSHOT, stop: () => ({ outcome: 'stopped', reason: null }) });
    const row = await readyRow();

    fireEvent.click(within(row).getByRole('button', { name: 'Stop node' }));

    expect(await screen.findByText(/Stopping node in \d+ s/)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDefined();
    expect(callsTo('monitor_stop')).toEqual([]);

    await stopNow();

    await waitFor(() =>
      expect(callsTo('monitor_stop')).toEqual([
        ['monitor_stop', { pid: 4100, force: false, birthId: 'born-4100' }],
      ]),
    );
  });

  it('stops nothing and puts the row back when Cancel is chosen', async () => {
    stub({ snapshot: NODE_SNAPSHOT, stop: () => ({ outcome: 'stopped', reason: null }) });
    const row = await readyRow();

    fireEvent.click(within(row).getByRole('button', { name: 'Stop node' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(callsTo('monitor_stop')).toEqual([]);
    expect(screen.queryByText(/Stopping node in/)).toBeNull();
    expect(within(portRow(5005)).getByRole('button', { name: 'Stop node' })).toBeDefined();
    expect(useAppStore.getState().monitorPendingStops).toEqual({});
  });

  it('shows Stopping while it runs, then Force stop once the process outlived the wait', async () => {
    let settle: (result: StopResult) => void = () => undefined;
    const pending = new Promise<StopResult>((resolve) => {
      settle = resolve;
    });
    stub({ snapshot: NODE_SNAPSHOT, stop: () => pending });
    const row = await readyRow();

    fireEvent.click(within(row).getByRole('button', { name: 'Stop node' }));
    await stopNow();

    await waitFor(() => expect(within(portRow(5005)).getByText('Stopping')).toBeDefined());
    expect(within(portRow(5005)).queryByRole('button', { name: 'Stop node' })).toBeNull();

    await act(async () => {
      settle({ outcome: 'still-running', reason: 'The process did not exit in time.' });
      await pending;
    });

    await waitFor(() =>
      expect(within(portRow(5005)).getByRole('button', { name: 'Force stop node' })).toBeDefined(),
    );
    expect(within(portRow(5005)).queryByText('Stopping')).toBeNull();
    expect(useAppStore.getState().monitorStopping).toEqual({ 4100: 'still-running' });
  });

  it('opens a force strip on the row and sends force only from its button', async () => {
    stub({
      snapshot: NODE_SNAPSHOT,
      stop: () => ({ outcome: 'still-running', reason: 'The process did not exit in time.' }),
    });
    const row = await readyRow();
    fireEvent.click(within(row).getByRole('button', { name: 'Stop node' }));
    await stopNow();
    fireEvent.click(await within(portRow(5005)).findByRole('button', { name: 'Force stop node' }));

    const strip = await screen.findByRole('group', { name: 'Force stop node' });

    expect(
      within(strip).getByText('Force stop ends it at once, without letting it save or clean up.'),
    ).toBeDefined();
    expect(callsTo('monitor_stop')).toHaveLength(1);
    stub({ snapshot: NODE_SNAPSHOT, stop: () => ({ outcome: 'stopped', reason: null }) });
    fireEvent.click(within(strip).getByRole('button', { name: 'Force stop' }));

    await waitFor(() =>
      expect(callsTo('monitor_stop').at(-1)).toEqual([
        'monitor_stop',
        { pid: 4100, force: true, birthId: 'born-4100' },
      ]),
    );
    expect(screen.queryByRole('group', { name: 'Force stop node' })).toBeNull();
  });

  it('closes the force strip and sends nothing on Keep running', async () => {
    stub({
      snapshot: NODE_SNAPSHOT,
      stop: () => ({ outcome: 'still-running', reason: 'The process did not exit in time.' }),
    });
    const row = await readyRow();
    fireEvent.click(within(row).getByRole('button', { name: 'Stop node' }));
    await stopNow();
    fireEvent.click(await within(portRow(5005)).findByRole('button', { name: 'Force stop node' }));
    const strip = await screen.findByRole('group', { name: 'Force stop node' });

    fireEvent.click(within(strip).getByRole('button', { name: 'Keep running' }));

    expect(screen.queryByRole('group', { name: 'Force stop node' })).toBeNull();
    expect(callsTo('monitor_stop')).toHaveLength(1);
  });

  it('keeps the row and reports the refusal when the process cannot be stopped', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ reportError });
    stub({
      snapshot: NODE_SNAPSHOT,
      stop: () => ({ outcome: 'refused', reason: 'This process is required by the system.' }),
    });
    const row = await readyRow();

    fireEvent.click(within(row).getByRole('button', { name: 'Stop node' }));
    await stopNow();

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't stop the process" }),
      ),
    );
    await waitFor(() => expect(within(portRow(5005)).queryByText('Stopping')).toBeNull());

    expect(hasPortRow(5005)).toBe(true);
    expect(within(portRow(5005)).getByRole('button', { name: 'Stop node' })).toBeDefined();
    expect(useAppStore.getState().monitorStopping).toEqual({});
  });
});

describe('the empty page', () => {
  it('teaches what fills it, with no filter above nothing', async () => {
    useAppStore.setState({ monitorPinned: [] });
    stub({ snapshot: EMPTY_SNAPSHOT });
    renderPage();

    const heading = await screen.findByRole('heading', { name: 'Nothing is running.' });

    expect(heading).toBeDefined();
    expect(screen.queryByText('Nothing tracked')).toBeNull();
    expect(screen.queryByRole('searchbox', { name: NAMES.searchMonitoring })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pin a port' })).toBeNull();
  });
});
