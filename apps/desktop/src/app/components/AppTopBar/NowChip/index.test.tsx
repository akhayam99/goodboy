// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type ProviderConnectionState,
  type ProviderId,
  type ProviderLimits,
  type Session,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import type { ProviderDisplayInfo } from '../../../../features/providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  harborline,
  runningState,
  seedColumn,
  sessionOf,
} from '../../../../features/workspace/testing/sessionColumn';
import { NowChip } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const RUNNING = sessionOf({ goal: 'Retry failed webhook deliveries', state: runningState() });
const ASKING = sessionOf({
  goal: 'Pick the retry backoff for notify-relay',
  state: runningState(),
});
const SCRIPT_ID = 'script-1';

const seed = (sessions: ReadonlyArray<Session>, questions: ReadonlyArray<Session> = []) => {
  seedColumn({ store: useAppStore, sessions, questions });
};

const withScript = (session: Session) => {
  useAppStore.setState({
    scriptRuns: {
      [session.id]: {
        [SCRIPT_ID]: {
          status: 'pending',
          result: null,
          runId: 'run-1',
          startedAt: Date.now(),
          name: 'pnpm dev',
        },
      },
    },
  });
};

const providerRow = ({
  id,
  connection,
}: {
  readonly id: ProviderId;
  readonly connection: ProviderConnectionState;
}): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection,
  version: '1.0.0',
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

const limitsOf = ({
  providerId,
  used,
}: {
  readonly providerId: ProviderId;
  readonly used: number;
}): ProviderLimits => ({
  providerId,
  plan: 'Max',
  status: 'ok',
  windows: [
    {
      kind: 'fiveHour',
      model: null,
      status: 'ok',
      usedFraction: used,
      resetsAt: brandId<IsoDateTime>({ value: new Date(Date.now() + 3_600_000).toISOString() }),
    },
  ],
  observedAt: brandId<IsoDateTime>({ value: new Date().toISOString() }),
});

const seedLimits = (providerLimits: Partial<Record<ProviderId, ProviderLimits>>) => {
  useAppStore.setState({
    providers: [
      providerRow({ id: 'anthropic', connection: 'connected' }),
      providerRow({ id: 'codex', connection: 'connected' }),
    ],
    providerLimits,
  });
};

const seedPorts = () => {
  useAppStore.setState({
    monitorSnapshot: {
      listeners: [{ port: 9000, address: '127.0.0.1', protocol: 'tcp', pid: 77 }],
      processes: [],
      takenAt: 1,
      isPlatformSupported: true,
    },
    monitorPinned: [{ port: 9000, description: 'Mock API' }],
  });
};

const trigger = () => screen.getByRole('button', { name: /running/ });

const open = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /running/ }));
  });
  return screen.getByRole('dialog', { name: 'Now' });
};

describe('NowChip', () => {
  it('draws a quiet ring and no Idle word when no session runs and no script plays', () => {
    seed([]);
    render(<NowChip onOpenScript={vi.fn()} />);

    expect(screen.queryByText('Idle')).toBeNull();
    expect(screen.queryByRole('button', { name: /^\d+ session/ })).toBeNull();
    screen.getByRole('button', { name: 'Nothing is running' });
  });

  it('leaves needs you to the Sessions switcher: a waiting session with nothing running reads Nothing is running', () => {
    seed([ASKING], [ASKING]);
    render(<NowChip onOpenScript={vi.fn()} />);

    screen.getByRole('button', { name: 'Nothing is running' });
    expect(screen.queryByText('Needs you')).toBeNull();
  });

  it('shows only the segments above zero, and names them all in one label', () => {
    seed([RUNNING]);
    const { container } = render(<NowChip onOpenScript={vi.fn()} />);

    expect(trigger().getAttribute('aria-label')).toBe('1 session running');
    expect(container.querySelector('[data-now-idle]')).toBeNull();
    within(trigger()).getByText('1');

    act(() => {
      withScript(RUNNING);
    });

    expect(trigger().getAttribute('aria-label')).toBe('1 session running, 1 script running');
    within(trigger()).getByText('2');
  });

  it('leaves needs you to the Sessions door and the Overview: no segment, no group, no next button', async () => {
    seed([RUNNING, ASKING], [ASKING]);
    withScript(RUNNING);
    const { container } = render(<NowChip onOpenScript={vi.fn()} />);

    expect(trigger().getAttribute('aria-label')).toBe('1 session running, 1 script running');
    expect(container.querySelector('[data-now-needs-you]')).toBeNull();
    const panel = await open();
    expect(within(panel).queryByRole('list', { name: 'Needs you' })).toBeNull();
    expect(within(panel).queryByText('Pick the retry backoff for notify-relay')).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Next that needs you' })).toBeNull();
    within(panel).getByRole('list', { name: 'Running' });
    within(panel).getByRole('list', { name: 'Scripts' });
  });

  it('stops every agent of the listed sessions with one button, and has none with no agent', async () => {
    const OTHER = sessionOf({ goal: 'Cache FX rates per request', state: runningState() });
    seed([RUNNING, OTHER]);
    stubStoryInvoke({ turn_cancel: null });
    useAppStore.setState({
      sessionPhaseRuns: {
        [RUNNING.id]: [
          anAgent({ sessionId: RUNNING.id, status: 'running' }),
          anAgent({ sessionId: RUNNING.id, status: 'running' }),
        ],
        [OTHER.id]: [anAgent({ sessionId: OTHER.id, status: 'running' })],
      },
    });
    const cancelTurnConfirmed = vi.fn(async () => ({ outcome: 'exited' as const, exitedAt: null }));
    useAppStore.setState({ cancelTurnConfirmed });
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'Stop 3 agents' }));
    });
    expect(cancelTurnConfirmed).toHaveBeenCalledTimes(3);

    act(() => {
      useAppStore.setState({ sessionPhaseRuns: {} });
    });
    expect(within(panel).queryByRole('button', { name: /^Stop \d/ })).toBeNull();
  });

  it('opens a session from its row and closes', async () => {
    seed([RUNNING]);
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();
    await act(async () => {
      fireEvent.click(within(panel).getByText('Retry failed webhook deliveries'));
    });

    expect(useAppStore.getState().currentSessionId).toBe(RUNNING.id);
    expect(screen.queryByRole('dialog', { name: 'Now' })).toBeNull();
  });

  it('counts the ports in use on a row that opens Ports, the home of that number, and closes', async () => {
    seed([RUNNING]);
    seedPorts();
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();
    const thisMac = within(panel).getByRole('list', { name: 'This Mac' });
    await act(async () => {
      fireEvent.click(within(thisMac).getByRole('button', { name: /1 port in use/ }));
    });

    expect(useAppStore.getState().drawer?.kind).toBe('monitoring');
    expect(screen.queryByRole('dialog', { name: 'Now' })).toBeNull();
  });

  it('says a process is running hot on its own row under the ports, and opens Monitoring', async () => {
    seed([RUNNING]);
    seedPorts();
    const process = {
      pid: 77,
      ppid: 1,
      pgid: 77,
      name: 'node',
      cwd: '/mock/harborline/payments-api',
      startedAt: 1,
      birthId: 'b',
      cpuPercent: 90,
      cpuInstantPercent: 90,
      rssBytes: 100,
      uid: 501,
      argsMasked: 'node server.js',
    };
    useAppStore.setState({
      monitorSnapshot: {
        listeners: [{ port: 9000, address: '127.0.0.1', protocol: 'tcp', pid: 77 }],
        processes: [process],
        takenAt: 1,
        isPlatformSupported: true,
      },
      monitorHotStreaks: { '77:b': 36 },
    });
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();
    const thisMac = within(panel).getByRole('list', { name: 'This Mac' });
    await act(async () => {
      fireEvent.click(within(thisMac).getByRole('button', { name: /1 process is running hot/ }));
    });

    expect(useAppStore.getState().drawer?.kind).toBe('monitoring');
  });

  it('adds no hot row while no process stayed hot', async () => {
    seed([RUNNING]);
    seedPorts();
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();

    expect(within(panel).queryByText(/running hot/)).toBeNull();
  });

  it('keeps Spend out of the pill and the popover: it lives in Impact', async () => {
    seed([RUNNING]);
    seedLimits({ anthropic: limitsOf({ providerId: 'anthropic', used: 0.4 }) });
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();

    expect(screen.queryByText(/today/)).toBeNull();
    expect(within(panel).queryByText(/Spend/)).toBeNull();
    expect(within(panel).queryByText(/\$/)).toBeNull();
  });

  it('says Nothing is running in the popover of an idle pill', async () => {
    seed([]);
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();

    within(panel).getByText('Nothing is running.');
  });

  it('counts the running sessions and carries no usage, whatever the providers report', async () => {
    seed([RUNNING]);
    seedLimits({
      anthropic: limitsOf({ providerId: 'anthropic', used: 0.93 }),
      codex: limitsOf({ providerId: 'codex', used: 0.4 }),
    });
    const { container } = render(<NowChip onOpenScript={vi.fn()} />);

    expect(trigger().getAttribute('aria-label')).toBe('1 session running');
    expect(container.querySelector('[data-usage-gauge]')).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    const panel = await open();
    expect(within(panel).queryByRole('list', { name: 'Usage' })).toBeNull();
    expect(within(panel).queryByText(/Connect a provider/)).toBeNull();
  });

  it('shows the iPhone link in This Mac and opens its settings from the row', async () => {
    seed([RUNNING]);
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'iPhone, Not paired' }));
    });

    expect(useAppStore.getState().appStudio).toMatchObject({
      kind: 'settings',
      focus: { scope: 'app', section: 'iphone' },
    });
    expect(screen.queryByRole('dialog', { name: 'Now' })).toBeNull();
  });

  it('names a session with a blank goal the way every session row does', async () => {
    seed([sessionOf({ goal: '   ', state: runningState() })]);
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();

    within(panel).getByRole('button', { name: /Untitled session/ });
  });

  it('opens the session hover card for a row after the pointer rests and drops it on leave', async () => {
    seed([RUNNING]);
    render(<NowChip onOpenScript={vi.fn()} />);
    const panel = await open();
    const row = within(panel).getByRole('button', { name: /Retry failed webhook deliveries/ });

    vi.useFakeTimers();
    fireEvent.mouseEnter(row);
    expect(screen.queryByTestId('session-hover-card')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('session-hover-card').textContent).toContain(
      'Retry failed webhook deliveries',
    );

    fireEvent.mouseLeave(row);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByTestId('session-hover-card')).toBeNull();
    vi.useRealTimers();
  });

  it('closes the hover card with the popover', async () => {
    seed([RUNNING]);
    render(<NowChip onOpenScript={vi.fn()} />);
    const panel = await open();
    const row = within(panel).getByRole('button', { name: /Retry failed webhook deliveries/ });

    vi.useFakeTimers();
    fireEvent.mouseEnter(row);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getAllByTestId('session-hover-card')).toHaveLength(1);
    vi.useRealTimers();

    await act(async () => {
      fireEvent.click(row);
    });

    expect(screen.queryByTestId('session-hover-card')).toBeNull();
  });

  it('hands a script row to the open callback and stops it in place', async () => {
    seed([RUNNING]);
    withScript(RUNNING);
    stubStoryInvoke({ workspace_script_cancel: () => undefined });
    const onOpenScript = vi.fn();
    render(<NowChip onOpenScript={onOpenScript} />);

    let panel = await open();
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'Stop pnpm dev' }));
    });
    expect(useAppStore.getState().scriptRuns[RUNNING.id]?.[SCRIPT_ID]?.status).toBe('cancelled');

    act(() => {
      withScript(RUNNING);
    });
    panel = screen.getByRole('dialog', { name: 'Now' });
    await act(async () => {
      fireEvent.click(
        within(panel).getByRole('button', {
          name: 'Show pnpm dev output from Retry failed webhook deliveries',
        }),
      );
    });

    expect(onOpenScript).toHaveBeenCalledOnce();
    expect(onOpenScript.mock.calls[0]?.[0]).toMatchObject({
      sessionId: RUNNING.id,
      scriptId: SCRIPT_ID,
    });
    expect(screen.queryByRole('dialog', { name: 'Now' })).toBeNull();
  });

  it('keeps a script running and says so when its stop fails', async () => {
    seed([RUNNING]);
    withScript(RUNNING);
    stubStoryInvoke({
      workspace_script_cancel: () => {
        throw new Error('process table locked');
      },
      db_execute: { rowsAffected: 1, lastInsertId: 0 },
      db_select: [],
    });
    render(<NowChip onOpenScript={vi.fn()} />);

    const panel = await open();
    await act(async () => {
      fireEvent.click(within(panel).getByRole('button', { name: 'Stop pnpm dev' }));
    });

    expect(useAppStore.getState().scriptRuns[RUNNING.id]?.[SCRIPT_ID]?.status).toBe('pending');
    await vi.waitFor(() =>
      expect(useAppStore.getState().notifications.map((notice) => notice.title)).toContain(
        "Couldn't stop the script",
      ),
    );
  });

  it('opens on the named popover layer, closes on escape with focus back, and on the backdrop', async () => {
    seed([RUNNING]);
    render(<NowChip onOpenScript={vi.fn()} />);

    await open();
    expect(document.body.querySelector('.z-popover')).not.toBeNull();

    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog', { name: 'Now' })).toBeNull();
    expect(document.activeElement).toBe(trigger());

    await open();
    const backdrop = document.body.querySelector('.z-popover-backdrop');
    expect(backdrop).not.toBeNull();
    await act(async () => {
      fireEvent.click(backdrop ?? document.body);
    });
    expect(screen.queryByRole('dialog', { name: 'Now' })).toBeNull();
  });

  it('leaves session signals out without a workspace but still shows scripts', () => {
    seed([ASKING]);
    useAppStore.setState({ currentWorkspaceId: null, workspaces: [harborline] });
    withScript(ASKING);
    render(<NowChip onOpenScript={vi.fn()} />);

    expect(trigger().getAttribute('aria-label')).toBe('1 script running');
  });
});
