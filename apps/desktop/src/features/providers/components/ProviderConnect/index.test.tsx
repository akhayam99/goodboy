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
vi.mock('../InlineTerminal', () => ({ InlineTerminal: () => <div>live terminal</div> }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ProviderId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { IDLE_CONNECT, type ProviderConnectState } from '../../../../store/slices/providers/types';
import {
  INITIAL_HEALTH,
  INITIAL_HEALTH_MAP,
} from '../../../../store/slices/providers/providerHealth';
import { buildProviderList, type AuthState, type ProviderStatus } from '../../providers';
import { ProviderConnect } from './index';

const SIGNED_IN: AuthState = { state: 'connected', identity: 'dana@harborline.dev', plan: 'max' };

let store: StoryStore;
const connectProvider = vi.fn(async () => undefined);
const cancelProviderConnect = vi.fn(async () => undefined);
const onDone = vi.fn();

type SeedParams = {
  readonly id?: ProviderId;
  readonly version?: string | null;
  readonly failed?: Pick<ProviderStatus, 'error' | 'errorKind'>;
  readonly auth?: AuthState | null;
  readonly connect?: Partial<ProviderConnectState>;
};

const seed = ({
  id = 'anthropic',
  version = '2.1.321 (Claude Code)',
  failed,
  auth = { state: 'disconnected', identity: null },
  connect = {},
}: SeedParams = {}) => {
  const status: ProviderStatus = {
    id,
    binary: 'claude',
    available: version !== null,
    version,
    error: failed?.error ?? null,
    errorKind: failed?.errorKind ?? (version === null ? 'notFound' : null),
  };
  const state = store.getInitialState();
  const missing: ProviderStatus = { ...status, available: false, errorKind: 'notFound' };
  store.setState({
    authResults: { [id]: auth },
    providers: buildProviderList(
      {
        anthropic: missing,
        codex: missing,
        cursor: missing,
        gemini: missing,
        copilot: missing,
        opencode: missing,
        openrouter: missing,
        moonshot: missing,
        custom: missing,
        acp: missing,
        [id]: status,
      },
      { [id]: auth },
      new Set(),
    ),
    providerConnect: { ...state.providerConnect, [id]: { ...IDLE_CONNECT, ...connect } },
    connectProvider,
    cancelProviderConnect,
    loadDetectedTerminals: async () => undefined,
  });
};

type MountParams = { readonly id?: ProviderId };

const mount = ({ id = 'anthropic' }: MountParams = {}) =>
  render(<ProviderConnect providerId={id} onDone={onDone} />);

const stepStates = () =>
  Array.from(document.querySelectorAll('[data-connect-step]')).map((step) =>
    step.getAttribute('data-connect-step'),
  );

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('an agent that is not on this Mac', () => {
  it('shows the official command and runs it only on Install', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
    seed({ version: null });
    mount();

    expect(stepStates()).toEqual(['current', 'later', 'later']);
    screen.getByText('curl -fsSL https://claude.ai/install.sh | bash');
    expect(connectProvider).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Install Claude' }));
    expect(connectProvider).toHaveBeenCalledWith({ providerId: 'anthropic', step: 'install' });
    vi.restoreAllMocks();
  });

  it('shows the command whole, never cut to one line, so it can be read before Install', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
    seed({ version: null });
    mount();

    const command = screen.getByText('curl -fsSL https://claude.ai/install.sh | bash');

    expect(command.closest('[data-truncated-text]')).toBeNull();
    vi.restoreAllMocks();
  });

  it('says why the install stopped and offers it again', () => {
    seed({
      version: null,
      connect: { phase: 'failed', step: 'install', errorTail: 'curl: could not resolve host' },
    });
    mount();

    expect(stepStates()).toEqual(['broken', 'later', 'later']);
    screen.getByText("Claude didn't install");
    screen.getByText('curl: could not resolve host');
    fireEvent.click(screen.getByRole('button', { name: 'Retry Claude' }));
    expect(connectProvider).toHaveBeenCalledExactlyOnceWith({
      providerId: 'anthropic',
      step: 'install',
    });
  });

  it('says which copy runs when the install worked and it still does not start', () => {
    const path = '/mock/npm/bin/claude';
    seed({
      version: null,
      failed: { error: 'exited with 127', errorKind: 'exit' },
      connect: { phase: 'failed', step: 'install', brokenPath: path },
    });
    const refreshProviders = vi.fn(async () => undefined);
    store.setState({ refreshProviders });
    mount();

    screen.getByText("Claude still doesn't start");
    screen.getByText(`The copy that runs is ${path}, so remove it if it is old.`);
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    expect(refreshProviders).toHaveBeenCalledOnce();
    expect(store.getState().providerConnect.anthropic.phase).toBe('idle');
  });

  it('can be stopped while it installs', () => {
    seed({ version: null, connect: { phase: 'working', step: 'install' } });
    mount();

    expect(stepStates()).toEqual(['working', 'later', 'later']);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Claude' }));
    expect(cancelProviderConnect).toHaveBeenCalledWith('anthropic');
  });

  it('says that it downloads and for how long, with no terminal', () => {
    vi.setSystemTime(new Date('2026-12-31T10:02:05.000Z'));
    seed({
      version: null,
      connect: {
        phase: 'working',
        step: 'install',
        runId: 'run-1',
        startedAt: Date.parse('2026-12-31T10:00:00.000Z'),
      },
    });
    mount();

    screen.getByText('Downloading. It can take a few minutes.');
    expect(screen.getByRole('timer').textContent).toBe('2m 5s');
    expect(screen.queryByText('live terminal')).toBeNull();
    vi.useRealTimers();
  });

  it('opens the terminal by itself when the install goes quiet, and can still be stopped', () => {
    seed({ version: null, connect: { phase: 'stall', step: 'install', runId: 'run-1' } });
    mount();

    expect(stepStates()).toEqual(['working', 'later', 'later']);
    screen.getByText('live terminal');
    screen.getByText(/If it asks you something, answer here/);
    screen.getByRole('button', { name: 'Cancel Claude' });
  });
});

describe('an agent that is here', () => {
  it('starts at the sign in', () => {
    seed();
    mount();

    expect(stepStates()).toEqual(['done', 'current', 'later']);
    screen.getByText('Claude Code 2.1.321 is on this Mac');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to Claude' }));
    expect(connectProvider).toHaveBeenCalledExactlyOnceWith({
      providerId: 'anthropic',
      step: 'login',
    });
  });

  it('signs in, and never installs, when the check of the sign in gave no answer', () => {
    seed({
      id: 'cursor',
      version: '2026.10.09',
      auth: { state: 'unknown', identity: null, reason: { kind: 'timed_out', secs: 10 } },
    });
    mount({ id: 'cursor' });

    screen.getByText(/2026\.10\.09 is on this Mac/);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to Cursor' }));
    expect(connectProvider).toHaveBeenCalledExactlyOnceWith({
      providerId: 'cursor',
      step: 'login',
    });
  });

  it("offers to install it again, or to look again, when it doesn't start", () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
    seed({ version: null, failed: { error: 'config line 12 is wrong', errorKind: 'exit' } });
    mount();

    expect(stepStates()).toEqual(['broken', 'later', 'later']);
    screen.getByText('config line 12 is wrong');
    screen.getByRole('button', { name: 'Check again' });
    fireEvent.click(screen.getByRole('button', { name: 'Install again Claude' }));
    expect(connectProvider).toHaveBeenCalledExactlyOnceWith({
      providerId: 'anthropic',
      step: 'install',
    });
    vi.restoreAllMocks();
  });

  it('asks for an update when it is too old to sign in', () => {
    const updateProviderCli = vi.fn(async () => undefined);
    seed({
      auth: {
        state: 'unknown',
        identity: null,
        verified: false,
        reason: { kind: 'cli_too_old', version: '2.1.37', minimum: '2.1.41' },
      },
    });
    store.setState({ updateProviderCli });
    mount();

    screen.getByText('Version 2.1.41 or later is needed.');
    fireEvent.click(screen.getByRole('button', { name: 'Update Claude' }));
    expect(updateProviderCli).toHaveBeenCalledWith('anthropic');
  });
});

describe('the sign in', () => {
  it('names the site and offers its page again only after four seconds', async () => {
    vi.useFakeTimers();
    seed({
      connect: { phase: 'handoff', step: 'login', authUrl: 'https://claude.ai/oauth?code=abc' },
    });
    mount();

    screen.getByText('Finish the sign in on claude.ai');
    expect(document.body.textContent).not.toContain('code=abc');
    expect(screen.queryByRole('button', { name: 'Open the page again' })).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(4_000));
    screen.getByRole('button', { name: 'Open the page again' });
  });

  it('offers a terminal after two minutes and on a failure', () => {
    seed({ connect: { phase: 'fallback-offered', step: 'login', command: 'claude auth login' } });
    mount();
    screen.getByText(/^The sign in is still open/);
    screen.getByRole('button', { name: /^Open in/ });
    cleanup();

    seed({
      connect: {
        phase: 'failed',
        step: 'login',
        command: 'claude auth login',
        errorTail: 'state mismatch',
      },
    });
    mount();
    expect(stepStates()).toEqual(['done', 'broken', 'later']);
    screen.getByText('state mismatch');
    screen.getByRole('button', { name: /^Open in/ });
    screen.getByRole('button', { name: 'Sign in to Claude' });
  });

  it('says that another window does it', () => {
    seed({ connect: { phase: 'blocked', step: 'login' } });
    mount();
    screen.getByText('Another window is signing in to Claude');
    expect(screen.queryByRole('button', { name: 'Sign in to Claude' })).toBeNull();
  });

  it('opens the terminal by itself when the tool asks something', () => {
    seed({ connect: { phase: 'stall', step: 'login', runId: 'run-1' } });
    mount();
    screen.getByText('live terminal');
  });
});

describe('a sign in that ended', () => {
  it('asks again though the last check still says connected', () => {
    seed({ auth: SIGNED_IN });
    store.setState({
      providerHealth: {
        ...INITIAL_HEALTH_MAP,
        anthropic: { ...INITIAL_HEALTH, standing: 'signed_out' },
      },
    });
    mount();

    expect(stepStates()).toEqual(['done', 'broken', 'later']);
    screen.getByText('Your Claude sign in ended');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to Claude' }));
    expect(connectProvider).toHaveBeenCalledOnce();
  });
});

describe('the proof', () => {
  it('shows who, the plan and the last day, then goes on by itself', async () => {
    vi.useFakeTimers();
    seed({
      auth: { ...SIGNED_IN, endsAt: '2027-01-12T09:00:00Z' },
      connect: { phase: 'success', step: 'login', identity: 'dana@harborline.dev' },
    });
    mount();

    expect(stepStates()).toEqual(['done', 'done', 'done']);
    screen.getByText('dana@harborline.dev, Max plan');
    screen.getByText(/^This sign in ends on .*2027/);
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(1_500));
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('stays when the plan has no agent, and offers another account', async () => {
    vi.useFakeTimers();
    seed({
      auth: { ...SIGNED_IN, plan: 'free' },
      connect: { phase: 'success', step: 'login', identity: 'dana@harborline.dev' },
    });
    mount();

    screen.getByText("This account can't run Claude Code 2.1.321");
    screen.getByRole('button', { name: 'Use another account' });
    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(onDone).not.toHaveBeenCalled();
  });

  it('never calls Copilot ready to work, because it cannot say who is signed in', () => {
    seed({
      id: 'copilot',
      version: '1.0.105',
      auth: {
        state: 'connected',
        identity: null,
        verified: false,
        reason: { kind: 'no_status' },
      },
    });
    mount({ id: 'copilot' });

    screen.getByText(/can't say who is signed in/);
    expect(screen.queryByText('Ready to work')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to Copilot' }));
    expect(connectProvider).toHaveBeenCalledExactlyOnceWith({
      providerId: 'copilot',
      step: 'login',
    });
  });
});
