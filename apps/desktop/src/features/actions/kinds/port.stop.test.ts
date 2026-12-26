import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerRow, MonitorProcess, MonitorSnapshot } from '@goodboy/core/monitoring';
import { nextSessionId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { bindTarget } from '../registry';
import type { ActionEnv } from '../types';
import { PORT_COMMAND_EVENT, PORT_FORCE_EVENT, type PortFacts } from './port';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const SESSION_ID = nextSessionId();

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const EMPTY_SNAPSHOT: MonitorSnapshot = {
  listeners: [],
  processes: [],
  takenAt: 1,
  isPlatformSupported: true,
};

type SnapshotParams = {
  readonly pids: ReadonlyArray<number>;
  readonly birthId: string;
};

const snapshotWith = ({ pids, birthId }: SnapshotParams): MonitorSnapshot => ({
  ...EMPTY_SNAPSHOT,
  processes: pids.map(
    (pid) =>
      ({
        pid,
        ppid: 1,
        pgid: pid,
        name: 'node',
        cwd: null,
        startedAt: 1,
        birthId,
        cpuPercent: 0,
        rssBytes: 0,
        uid: 501,
        argsMasked: '',
      }) satisfies MonitorProcess,
  ),
});

const scriptEntry = ({ pid }: { readonly pid: number }): LedgerRow => ({
  spawnId: `script-${pid}`,
  kind: 'script',
  pid,
  pgid: pid,
  sessionId: SESSION_ID,
  mountPath: null,
  cwd: '/work/payments-api',
  startedAt: 1,
});

const callsTo = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

const copied: Array<string> = [];

const env = (): ActionEnv => ({
  getState: () => useAppStore.getState(),
  showToast: vi.fn(),
  copyText: async ({ text }) => {
    copied.push(text);
  },
  origin: 'overflow',
  anchorKey: null,
  viewing: null,
});

type FactsParams = {
  readonly facts: PortFacts;
};

const bound = ({ facts }: FactsParams) => {
  const found = bindTarget({ state: useAppStore.getState(), target: { kind: 'port', facts } });
  if (found === null) {
    throw new Error('the port target did not bind');
  }
  return found;
};

const idsOf = ({ facts }: FactsParams): ReadonlyArray<string> =>
  bound({ facts })
    .resolve()
    .map((action) => action.id);

const FOREIGN: PortFacts = {
  port: 5173,
  layer: 'listening',
  description: '',
  holder: { pid: 4100, name: 'node', spawnId: null, owner: null },
};

const OWNED: PortFacts = {
  port: 4001,
  layer: 'goodboy',
  description: '',
  holder: { pid: 6200, name: 'node', spawnId: 'script-6200', owner: 'Terminal · payments-api' },
};

describe('the port kind, live verbs', () => {
  it('lists Open in browser, Show command line, Pin, Hide, Copy URL, then Stop and Force stop for a held port', () => {
    expect(idsOf({ facts: FOREIGN })).toEqual([
      'port.openInBrowser',
      'port.showCommand',
      'port.pin',
      'port.hide',
      'port.copyAddress',
      'port.stop',
      'port.forceStop',
    ]);
  });

  it('keeps Edit description and Unpin ahead of Stop on a pinned port', () => {
    expect(idsOf({ facts: { ...FOREIGN, layer: 'pinned', description: 'Ledger web' } })).toEqual([
      'port.openInBrowser',
      'port.showCommand',
      'port.editDescription',
      'port.unpin',
      'port.copyAddress',
      'port.stop',
      'port.forceStop',
    ]);
  });

  it('offers no Stop, no Open and no Copy address when the row carries no holder', () => {
    expect(idsOf({ facts: { port: 5173, layer: 'workspace', description: '' } })).toEqual([
      'port.pin',
      'port.hide',
    ]);
  });

  it('offers no Stop on a held port whose process id is unknown', () => {
    const ids = idsOf({
      facts: { ...FOREIGN, holder: { pid: null, name: 'node', spawnId: null, owner: null } },
    });
    expect(ids).toEqual(['port.openInBrowser', 'port.pin', 'port.hide', 'port.copyAddress']);
  });

  it('offers Stop, Force stop and Show command line on a process that holds no port', () => {
    const facts: PortFacts = {
      port: null,
      layer: 'goodboy',
      description: '',
      holder: {
        pid: 6301,
        name: 'zsh',
        spawnId: 'terminal-6301',
        owner: 'Terminal · payments-api',
      },
    };

    expect([...idsOf({ facts })].sort()).toEqual([
      'port.forceStop',
      'port.showCommand',
      'port.stop',
    ]);
  });

  it('asks nothing before Stop or Force stop', () => {
    const resolved = bound({ facts: OWNED }).resolve();

    expect(resolved.find((action) => action.id === 'port.stop')?.confirm ?? null).toBeNull();
    expect(resolved.find((action) => action.id === 'port.forceStop')?.confirm ?? null).toBeNull();
  });

  it('offers Reveal and Open session only when the row knows its folder and session', () => {
    expect(idsOf({ facts: FOREIGN })).not.toContain('port.reveal');
    expect(idsOf({ facts: FOREIGN })).not.toContain('port.goToSession');
    const ids = idsOf({
      facts: { ...FOREIGN, folder: '/work/payments-api', sessionId: SESSION_ID },
    });
    expect(ids).toContain('port.reveal');
    expect(ids).toContain('port.goToSession');
  });

  it('names the session verb Open session, one word with the tab and the project row', () => {
    const resolved = bound({
      facts: { ...FOREIGN, folder: '/work/payments-api', sessionId: SESSION_ID },
    }).resolve();

    expect(resolved.find((action) => action.id === 'port.goToSession')?.label).toBe('Open session');
  });

  it('blocks both verbs while the stop is running', () => {
    useAppStore.setState({ monitorStopping: { 4100: 'stopping' } });

    const resolved = bound({ facts: FOREIGN }).resolve();

    expect(resolved.find((action) => action.id === 'port.stop')?.blockedReason).toBe('Stopping');
    expect(resolved.find((action) => action.id === 'port.forceStop')?.blockedReason).toBe(
      'Stopping',
    );
  });

  it('blocks Stop while a stop is waiting to run', () => {
    useAppStore.setState({
      monitorPendingStops: {
        4100: {
          pid: 4100,
          birthId: null,
          spawnId: null,
          name: 'node',
          startedAt: 1,
          endsAt: 5001,
        },
      },
    });

    const resolved = bound({ facts: FOREIGN }).resolve();

    expect(resolved.find((action) => action.id === 'port.stop')?.blockedReason).toBe('Stopping');
  });

  it('drops Stop and explains Force stop once the process outlived the wait', () => {
    useAppStore.setState({ monitorStopping: { 4100: 'still-running' } });

    const resolved = bound({ facts: FOREIGN }).resolve();

    expect(resolved.map((action) => action.id)).not.toContain('port.stop');
    expect(resolved.find((action) => action.id === 'port.forceStop')?.description).toBe(
      "It didn't stop on its own",
    );
  });
});

describe('Stop and Force stop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const waitOut = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(5_000);
  };

  const stubStopped = (): void => {
    stubStoryInvoke({
      monitor_snapshot: EMPTY_SNAPSHOT,
      process_ledger_list: [],
      monitor_stop: { outcome: 'stopped', reason: null },
    });
  };

  it('waits five seconds before it stops a process Goodboy did not start', async () => {
    stubStopped();

    const outcome = await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });

    expect(outcome).toBe('unchanged');
    expect(useAppStore.getState().monitorPendingStops[4100]?.name).toBe('node');
    expect(callsTo('monitor_stop')).toEqual([]);

    await waitOut();

    expect(callsTo('monitor_stop')).toEqual([
      ['monitor_stop', { pid: 4100, force: false, birthId: null }],
    ]);
    expect(useAppStore.getState().monitorPendingStops).toEqual({});
    expect(useAppStore.getState().monitorStopping).toEqual({});
    expect(useAppStore.getState().monitorLastStop?.name).toBe('node');
  });

  it('stops nothing when the wait is cancelled', async () => {
    stubStopped();

    await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });
    useAppStore.getState().cancelStop({ pid: 4100 });
    await waitOut();

    expect(callsTo('monitor_stop')).toEqual([]);
    expect(useAppStore.getState().monitorPendingStops).toEqual({});
    expect(useAppStore.getState().monitorLastStop).toBeNull();
  });

  it('stops at once on Stop now and never a second time when the timer ends', async () => {
    stubStopped();

    await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });
    await useAppStore.getState().stopNow({ pid: 4100 });
    await waitOut();

    expect(callsTo('monitor_stop')).toEqual([
      ['monitor_stop', { pid: 4100, force: false, birthId: null }],
    ]);
  });

  it('keeps one wait per process when Stop is chosen twice', async () => {
    stubStopped();

    await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });
    await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });
    await waitOut();

    expect(callsTo('monitor_stop')).toHaveLength(1);
  });

  it('stops a Goodboy row through its spawn id after the wait', async () => {
    stubStoryInvoke({
      monitor_snapshot: EMPTY_SNAPSHOT,
      process_ledger_list: [scriptEntry({ pid: 6200 })],
      monitor_stop: { outcome: 'stopped', reason: null },
    });
    useAppStore.setState({ monitorLedger: [scriptEntry({ pid: 6200 })], scriptRuns: {} });

    await bound({ facts: OWNED }).run({ actionId: 'port.stop', env: env() });
    await waitOut();

    expect(callsTo('monitor_stop')).toEqual([
      ['monitor_stop', { pid: 6200, force: false, birthId: null }],
    ]);
  });

  it('stops an agent run at once, with no wait', async () => {
    const turn: LedgerRow = { ...scriptEntry({ pid: 6400 }), spawnId: 'turn-6400', kind: 'turn' };
    stubStoryInvoke({
      monitor_snapshot: EMPTY_SNAPSHOT,
      process_ledger_list: [turn],
      monitor_stop: { outcome: 'stopped', reason: null },
    });
    useAppStore.setState({ monitorLedger: [turn] });

    await useAppStore.getState().scheduleStop({ pid: 6400, spawnId: 'turn-6400', name: 'Turn' });

    expect(useAppStore.getState().monitorPendingStops).toEqual({});
    expect(callsTo('monitor_stop')).toHaveLength(1);
  });

  it('keeps the row and reports the refusal once the wait ends', async () => {
    const reportError = vi.fn(async () => undefined);
    stubStoryInvoke({
      monitor_snapshot: EMPTY_SNAPSHOT,
      process_ledger_list: [],
      monitor_stop: { outcome: 'refused', reason: 'This process is required by the system.' },
    });
    useAppStore.setState({ reportError });

    await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });
    await waitOut();

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't stop the process" }),
    );
    expect(useAppStore.getState().monitorStopping).toEqual({});
    expect(useAppStore.getState().monitorLastStop).toBeNull();
  });

  it('offers Force stop after a process that did not exit', async () => {
    stubStoryInvoke({
      monitor_snapshot: EMPTY_SNAPSHOT,
      process_ledger_list: [],
      monitor_stop: { outcome: 'still-running', reason: 'The process did not exit in time.' },
    });

    await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });
    await waitOut();

    expect(useAppStore.getState().monitorStopping).toEqual({ 4100: 'still-running' });
    expect(idsOf({ facts: FOREIGN })).toContain('port.forceStop');
    expect(idsOf({ facts: FOREIGN })).not.toContain('port.stop');
  });

  it('asks the row to open its force strip and stops nothing by itself', async () => {
    const seen: Array<number> = [];
    const listener = (event: Event): void => {
      if (event instanceof CustomEvent) {
        seen.push(event.detail.pid);
      }
    };
    window.addEventListener(PORT_FORCE_EVENT, listener);

    const outcome = await bound({ facts: OWNED }).run({
      actionId: 'port.forceStop',
      env: env(),
    });
    window.removeEventListener(PORT_FORCE_EVENT, listener);
    await waitOut();

    expect(outcome).toBe('unchanged');
    expect(seen).toEqual([6200]);
    expect(callsTo('monitor_stop')).toEqual([]);
  });

  it('asks the row to show its command line', async () => {
    const seen: Array<number> = [];
    const listener = (event: Event): void => {
      if (event instanceof CustomEvent) {
        seen.push(event.detail.pid);
      }
    };
    window.addEventListener(PORT_COMMAND_EVENT, listener);

    await bound({ facts: FOREIGN }).run({ actionId: 'port.showCommand', env: env() });
    window.removeEventListener(PORT_COMMAND_EVENT, listener);

    expect(seen).toEqual([4100]);
  });

  it('stops every process of a group after the wait', async () => {
    stubStopped();
    const facts: PortFacts = {
      port: null,
      layer: 'goodboy',
      description: '',
      group: {
        key: 'session:1',
        title: 'Cascadia',
        members: [
          { pid: 4100, spawnId: null, name: 'node' },
          { pid: 4200, spawnId: null, name: 'vite' },
        ],
      },
    };

    await bound({ facts }).run({ actionId: 'port.stopAll', env: env() });
    await waitOut();

    expect(callsTo('monitor_stop').map(([, args]) => args)).toEqual([
      { pid: 4100, force: false, birthId: null },
      { pid: 4200, force: false, birthId: null },
    ]);
  });

  it('sends the birth id sampled when Stop was chosen, not the one a reused pid has later', async () => {
    stubStopped();
    useAppStore.setState({ monitorSnapshot: snapshotWith({ pids: [4100], birthId: 'born-1' }) });

    await bound({ facts: FOREIGN }).run({ actionId: 'port.stop', env: env() });
    useAppStore.setState({ monitorSnapshot: snapshotWith({ pids: [4100], birthId: 'born-2' }) });
    await waitOut();

    expect(callsTo('monitor_stop')).toEqual([
      ['monitor_stop', { pid: 4100, force: false, birthId: 'born-1' }],
    ]);
  });

  it('samples the birth id of every member when a group stops', async () => {
    stubStopped();
    useAppStore.setState({
      monitorSnapshot: snapshotWith({ pids: [4100, 4200], birthId: 'born-1' }),
    });
    const facts: PortFacts = {
      port: null,
      layer: 'goodboy',
      description: '',
      group: {
        key: 'session:1',
        title: 'Cascadia',
        members: [
          { pid: 4100, spawnId: null, name: 'node' },
          { pid: 4200, spawnId: null, name: 'vite' },
        ],
      },
    };

    await bound({ facts }).run({ actionId: 'port.stopAll', env: env() });
    useAppStore.setState({ monitorSnapshot: snapshotWith({ pids: [4100, 4200], birthId: 'x' }) });
    await waitOut();

    expect(callsTo('monitor_stop').map(([, args]) => args)).toEqual([
      { pid: 4100, force: false, birthId: 'born-1' },
      { pid: 4200, force: false, birthId: 'born-1' },
    ]);
  });

  it('carries the sampled birth id into a Goodboy row that falls back to its process', async () => {
    stubStoryInvoke({
      monitor_snapshot: EMPTY_SNAPSHOT,
      process_ledger_list: [scriptEntry({ pid: 6200 })],
      monitor_stop: { outcome: 'stopped', reason: null },
    });
    useAppStore.setState({
      monitorLedger: [scriptEntry({ pid: 6200 })],
      scriptRuns: {},
      monitorSnapshot: snapshotWith({ pids: [6200], birthId: 'born-9' }),
    });

    await bound({ facts: OWNED }).run({ actionId: 'port.stop', env: env() });
    useAppStore.setState({ monitorSnapshot: snapshotWith({ pids: [6200], birthId: 'x' }) });
    await waitOut();

    expect(callsTo('monitor_stop')).toEqual([
      ['monitor_stop', { pid: 6200, force: false, birthId: 'born-9' }],
    ]);
  });

  it('refuses Stop on a port with no holder', async () => {
    const outcome = await bound({
      facts: { port: 5173, layer: 'workspace', description: '' },
    }).run({ actionId: 'port.stop', env: env() });

    expect(outcome).toBe('unchanged');
    expect(useAppStore.getState().monitorPendingStops).toEqual({});
  });
});

describe('Copy address and Open in browser', () => {
  it('copies the local URL of the port', async () => {
    copied.length = 0;

    await bound({ facts: FOREIGN }).run({ actionId: 'port.copyAddress', env: env() });

    expect(copied).toEqual(['http://localhost:5173']);
  });

  it('opens the local address in the browser', async () => {
    stubStoryInvoke({ open_url: null });

    await bound({ facts: FOREIGN }).run({ actionId: 'port.openInBrowser', env: env() });

    expect(callsTo('open_url')).toEqual([['open_url', { url: 'http://localhost:5173' }]]);
  });
});
