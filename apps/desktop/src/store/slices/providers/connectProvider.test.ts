import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import type { ProviderStatus } from '../../../features/providers/providers';
import { cancelProviderConnect } from './cancelProviderConnect';
import { connectProvider } from './connectProvider';
import {
  INITIAL_CONNECT_MAP,
  INITIAL_LIFECYCLE_MAP,
  type ProviderConnectPhase,
  type ProviderConnectStep,
} from './types';

type Answer = {
  readonly state: string;
  readonly identity: string | null;
  readonly reason?: { readonly kind: string };
};

const mocks = vi.hoisted(() => ({
  outputHandler: null as ((payload: unknown) => void) | null,
  exitHandler: null as ((payload: unknown) => void) | null,
  invokeProviderLifecycleRun: vi.fn(
    async (_params: { readonly runId: string; readonly action: string }) => undefined,
  ),
  invokeProviderLifecycleCancel: vi.fn(async () => undefined),
  listenLifecycleOutput: vi.fn(async (handler: (payload: unknown) => void) => {
    mocks.outputHandler = handler;
    return vi.fn();
  }),
  listenLifecycleExit: vi.fn(async (handler: (payload: unknown) => void) => {
    mocks.exitHandler = handler;
    return vi.fn();
  }),
  requestOpenLink: vi.fn(),
  checkProviderAuth: vi.fn(async (): Promise<Answer> => ({
    state: 'disconnected',
    identity: null,
  })),
}));

vi.mock('../../../features/providers/provider-lifecycle', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../features/providers/provider-lifecycle')>();
  return {
    ...actual,
    invokeProviderLifecycleRun: mocks.invokeProviderLifecycleRun,
    invokeProviderLifecycleCancel: mocks.invokeProviderLifecycleCancel,
    listenLifecycleOutput: mocks.listenLifecycleOutput,
    listenLifecycleExit: mocks.listenLifecycleExit,
  };
});

vi.mock('../../../features/providers/providers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../features/providers/providers')>();
  return {
    ...actual,
    checkProviderAuth: mocks.checkProviderAuth,
  };
});

vi.mock('../../../shared/lib/requestOpenLink', () => ({
  requestOpenLink: mocks.requestOpenLink,
}));

const AUTH_URL = 'https://claude.ai/oauth/authorize?code=1';

const actions = () => mocks.invokeProviderLifecycleRun.mock.calls.map(([params]) => params.action);

const outside = (url: string) => ({ url, sessionId: null, place: 'outside' });

type Harness = {
  readonly phase: () => ProviderConnectPhase;
  readonly connect: (providerId: ProviderId, step?: ProviderConnectStep) => Promise<void>;
  readonly cancel: (providerId: ProviderId) => Promise<void>;
  readonly emitOutput: (text: string) => void;
  readonly emitBytes: (bytes: ReadonlyArray<number>) => void;
  readonly emitExit: (params: {
    readonly exitCode: number;
    readonly authState: string;
    readonly identity: string | null;
    readonly reason?: { readonly kind: string };
    readonly status?: Partial<ProviderStatus>;
  }) => void;
  readonly identity: () => string | null;
  readonly errorTail: () => string | null;
  readonly authUrl: () => string | null;
  readonly brokenPath: () => string | null;
  readonly wasReady: () => boolean;
};

const harness = ({ broken }: { readonly broken?: ProviderId } = {}): Harness => {
  let state: Record<string, unknown> = {
    providerConnect: { ...INITIAL_CONNECT_MAP },
    providerLifecycle: { ...INITIAL_LIFECYCLE_MAP },
    providers: PROVIDER_IDS.map((id) => ({
      id,
      connection: id === 'copilot' ? 'connected' : 'unknown',
      ...(id === broken && { errorKind: 'exit' }),
    })),
    refreshProviders: vi.fn(async () => undefined),
    emitNotification: vi.fn(async () => undefined),
  };
  const set = vi.fn(
    (
      update:
        Record<string, unknown> | ((current: Record<string, unknown>) => Record<string, unknown>),
    ) => {
      const patch = typeof update === 'function' ? update(state) : update;
      state = { ...state, ...patch };
    },
  );
  const get = vi.fn(() => state);
  let current: ProviderId = 'anthropic';
  const entry = () =>
    (state.providerConnect as Record<string, Record<string, unknown>>)[current] ?? {};
  const connect = connectProvider(set as never, get as never);
  return {
    phase: () => entry().phase as ProviderConnectPhase,
    identity: () => (entry().identity as string | null) ?? null,
    errorTail: () => (entry().errorTail as string | null) ?? null,
    authUrl: () => (entry().authUrl as string | null) ?? null,
    brokenPath: () => {
      const { brokenPath } = entry();
      return typeof brokenPath === 'string' ? brokenPath : null;
    },
    wasReady: () => entry().wasReady === true,
    connect: (providerId, step = 'login') => {
      current = providerId;
      return connect({ providerId, step });
    },
    cancel: cancelProviderConnect(set as never, get as never),
    emitOutput: (text: string) => {
      mocks.outputHandler?.({
        runId: mocks.invokeProviderLifecycleRun.mock.calls.at(-1)?.[0]?.runId,
        data: btoa(text),
      });
    },
    emitBytes: (bytes) => {
      mocks.outputHandler?.({
        runId: mocks.invokeProviderLifecycleRun.mock.calls.at(-1)?.[0]?.runId,
        data: btoa(String.fromCharCode(...bytes)),
      });
    },
    emitExit: ({ exitCode, authState, identity, reason, status }) => {
      mocks.exitHandler?.({
        runId: mocks.invokeProviderLifecycleRun.mock.calls.at(-1)?.[0]?.runId,
        exitCode,
        status: {
          id: 'anthropic',
          binary: 'claude',
          available: true,
          version: null,
          error: null,
          ...status,
        },
        auth: { state: authState, identity, ...(reason !== undefined && { reason }) },
      });
    },
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  mocks.outputHandler = null;
  mocks.exitHandler = null;
  mocks.checkProviderAuth.mockResolvedValue({ state: 'disconnected', identity: null });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('connectProvider', () => {
  it('opens the detected auth url exactly once per run when goodboy owns the tab', async () => {
    const h = harness();
    await h.connect('cursor');
    h.emitOutput(`visit ${AUTH_URL} to continue\n`);
    h.emitOutput(`still waiting, open ${AUTH_URL}\n`);
    expect(mocks.requestOpenLink).toHaveBeenCalledTimes(1);
    expect(mocks.requestOpenLink).toHaveBeenCalledWith(outside(AUTH_URL));
    expect(h.phase()).toBe('handoff');
  });

  it.each(['anthropic', 'codex'] as const)(
    'never opens a tab for %s, whose cli opens its own, but keeps the url',
    async (providerId) => {
      const h = harness();
      await h.connect(providerId);
      h.emitOutput(`visit ${AUTH_URL} to continue\n`);
      expect(mocks.requestOpenLink).not.toHaveBeenCalled();
      expect(h.phase()).toBe('handoff');
      expect(h.authUrl()).toBe(AUTH_URL);
    },
  );

  it('ignores a docs link and still opens the real auth url printed after it', async () => {
    const h = harness();
    await h.connect('cursor');
    h.emitOutput('see https://docs.cursor.com/en/cli/installation\n');
    expect(mocks.requestOpenLink).not.toHaveBeenCalled();
    h.emitOutput(`open ${AUTH_URL}\n`);
    expect(mocks.requestOpenLink).toHaveBeenCalledWith(outside(AUTH_URL));
    expect(h.phase()).toBe('handoff');
  });

  it('keeps the more auth-specific url without opening a second tab', async () => {
    const h = harness();
    await h.connect('cursor');
    h.emitOutput('trouble? https://cursor.com/login\n');
    expect(mocks.requestOpenLink).toHaveBeenCalledWith(outside('https://cursor.com/login'));
    h.emitOutput(`open ${AUTH_URL}\n`);
    expect(mocks.requestOpenLink).toHaveBeenCalledTimes(1);
    expect(h.authUrl()).toBe(AUTH_URL);
  });

  it('opens an auth url that arrives split across two pty chunks', async () => {
    const h = harness();
    await h.connect('cursor');
    h.emitOutput('open https://claude.ai/oauth/authoriz');
    expect(mocks.requestOpenLink).not.toHaveBeenCalled();
    h.emitOutput('e?code=1 to continue\n');
    expect(mocks.requestOpenLink).toHaveBeenCalledWith(outside(AUTH_URL));
    expect(h.phase()).toBe('handoff');
  });

  it('waits for the line to end before opening a url still being written', async () => {
    const h = harness();
    await h.connect('cursor');
    h.emitOutput(`open ${AUTH_URL}`);
    expect(mocks.requestOpenLink).not.toHaveBeenCalled();
  });

  it('passes NO_OPEN_BROWSER to the cursor login so only goodboy opens the tab', async () => {
    const h = harness();
    await h.connect('cursor');
    expect(mocks.invokeProviderLifecycleRun).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'login', env: { NO_OPEN_BROWSER: '1' } }),
    );
  });

  it('separates a provider already busy elsewhere from a real failure', async () => {
    const h = harness();
    mocks.invokeProviderLifecycleRun.mockRejectedValueOnce({
      kind: 'busy',
      message: 'a lifecycle run is already active for provider: anthropic',
    });
    await h.connect('anthropic');
    expect(h.phase()).toBe('blocked');
    expect(h.errorTail()).toBeNull();

    const other = harness();
    mocks.invokeProviderLifecycleRun.mockRejectedValueOnce({
      kind: 'io',
      message: 'openpty failed',
    });
    await other.connect('anthropic');
    expect(other.phase()).toBe('failed');
    expect(other.errorTail()).toBe('openpty failed');
  });

  it('never runs a login command for a manual-tier provider', async () => {
    const h = harness();
    await h.connect('custom');
    expect(mocks.invokeProviderLifecycleRun).not.toHaveBeenCalled();
  });

  it('flags a stall after 15s of silence and rearms the timer on every output byte', async () => {
    const h = harness();
    await h.connect('anthropic');
    await vi.advanceTimersByTimeAsync(14_000);
    expect(h.phase()).toBe('working');
    h.emitOutput('pick an option: ');
    await vi.advanceTimersByTimeAsync(14_000);
    expect(h.phase()).toBe('working');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.phase()).toBe('stall');
  });

  it('keeps an install that downloads in silence at work for minutes', async () => {
    const h = harness();
    void h.connect('anthropic', 'install');
    await vi.advanceTimersByTimeAsync(290_000);
    expect(h.phase()).toBe('working');
    h.emitOutput('Setting up Claude Code\r\n');
    await vi.advanceTimersByTimeAsync(290_000);
    expect(h.phase()).toBe('working');
    await vi.advanceTimersByTimeAsync(11_000);
    expect(h.phase()).toBe('stall');
  });

  it('shows the terminal of an install that asks, until the sign in starts', async () => {
    const h = harness();
    void h.connect('codex', 'install');
    await vi.advanceTimersByTimeAsync(14_000);
    h.emitOutput('Replace the copy that is here? [y/N] ');
    await vi.advanceTimersByTimeAsync(14_000);
    expect(h.phase()).toBe('working');
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.phase()).toBe('stall');
    h.emitOutput('y');
    await vi.advanceTimersByTimeAsync(1_000);
    expect(h.phase()).toBe('stall');

    h.emitExit({ exitCode: 0, authState: 'disconnected', identity: null });
    await vi.advanceTimersByTimeAsync(0);
    expect(actions()).toEqual(['install', 'login']);
    expect(h.phase()).toBe('working');
  });

  it('names the copy that runs, and signs in nowhere, when it still does not start', async () => {
    const h = harness();
    const path = '/mock/npm/bin/codex';
    void h.connect('codex', 'install');
    await vi.advanceTimersByTimeAsync(0);
    h.emitExit({
      exitCode: 0,
      authState: 'unknown',
      identity: null,
      status: { available: false, path, errorKind: 'exit', error: 'exited with 127' },
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(actions()).toEqual(['install']);
    expect(h.phase()).toBe('failed');
    expect(h.brokenPath()).toBe(path);
  });

  it('never goes on to the sign in when Install again changed nothing', async () => {
    const h = harness({ broken: 'gemini' });
    const path = '/mock/.local/bin/agy';
    void h.connect('gemini', 'install');
    await vi.advanceTimersByTimeAsync(0);
    h.emitExit({
      exitCode: 0,
      authState: 'unknown',
      identity: null,
      status: { available: false, path, errorKind: 'timeout', error: 'detection timed out' },
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(actions()).toEqual(['install']);
    expect([h.phase(), h.brokenPath()]).toEqual(['failed', path]);
  });

  it('gives a first install that is slow to answer its sign in', async () => {
    const h = harness();
    void h.connect('gemini', 'install');
    await vi.advanceTimersByTimeAsync(0);
    h.emitExit({
      exitCode: 0,
      authState: 'unknown',
      identity: null,
      status: { available: false, path: '/mock/.local/bin/agy', errorKind: 'timeout' },
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(actions()).toEqual(['install', 'login']);
  });

  it('remembers through a cancel, and a second one, that the agent was ready before', async () => {
    const h = harness();
    await h.connect('copilot');
    await h.cancel('copilot');
    expect([h.phase(), h.wasReady()]).toEqual(['cancelled', true]);
  });

  it('never calls an agent ready before when it was installed in the same go', async () => {
    const h = harness();
    void h.connect('copilot', 'install');
    await vi.advanceTimersByTimeAsync(0);
    h.emitExit({ exitCode: 0, authState: 'connected', identity: null });
    await vi.advanceTimersByTimeAsync(0);
    await h.cancel('copilot');
    await h.connect('copilot');
    await h.cancel('copilot');
    expect([h.phase(), h.wasReady()]).toEqual(['cancelled', false]);
  });

  it('never installs from Sign in, though the last check gave no answer', async () => {
    const h = harness();
    await h.connect('cursor');
    expect(actions()).toEqual(['login']);
  });

  it('keeps a sign in open while the tool cannot say who is signed in', async () => {
    const h = harness();
    const noStatus = { state: 'connected', identity: null, reason: { kind: 'no_status' } };
    mocks.checkProviderAuth.mockResolvedValue(noStatus);
    await h.connect('copilot');
    h.emitOutput('open https://github.com/login/device?user_code=AAAA-BBBB\n');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(h.phase()).toBe('handoff');
    expect(mocks.invokeProviderLifecycleCancel).not.toHaveBeenCalled();

    h.emitExit({ exitCode: 1, authState: 'connected', identity: null, reason: noStatus.reason });
    expect(h.phase()).toBe('failed');
  });

  it('takes the word of a tool that cannot say who is signed in when it ends well', async () => {
    const h = harness();
    await h.connect('copilot');
    h.emitExit({
      exitCode: 0,
      authState: 'connected',
      identity: null,
      reason: { kind: 'no_status' },
    });
    expect(h.phase()).toBe('success');
  });

  it('escalates the handoff to waiting-long at 30s and fallback-offered at 120s', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitOutput(`open ${AUTH_URL}\n`);
    await vi.advanceTimersByTimeAsync(31_000);
    expect(h.phase()).toBe('waiting-long');
    await vi.advanceTimersByTimeAsync(90_000);
    expect(h.phase()).toBe('fallback-offered');
  });

  it('lets the auth probe win over a nonzero exit code', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitExit({ exitCode: 1, authState: 'connected', identity: 'a@b.com' });
    expect(h.phase()).toBe('success');
    expect(h.identity()).toBe('a@b.com');
  });

  it('reports a clean exit with no probe verdict as finished-unverified', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitExit({ exitCode: 0, authState: 'unknown', identity: null });
    expect(h.phase()).toBe('finished-unverified');
  });

  it('still reaches success when the callback lands after the process exited', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitExit({ exitCode: 0, authState: 'unknown', identity: null });
    expect(h.phase()).toBe('finished-unverified');

    mocks.checkProviderAuth.mockResolvedValue({ state: 'connected', identity: 'a@b.com' });
    await vi.advanceTimersByTimeAsync(4_000);

    expect(h.phase()).toBe('success');
    expect(h.identity()).toBe('a@b.com');
  });

  it('gives up probing once the post-exit window closes', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitExit({ exitCode: 0, authState: 'unknown', identity: null });
    await vi.advanceTimersByTimeAsync(61_000);
    expect(vi.getTimerCount()).toBe(0);

    mocks.checkProviderAuth.mockResolvedValue({ state: 'connected', identity: 'a@b.com' });
    await vi.advanceTimersByTimeAsync(120_000);

    expect(h.phase()).toBe('finished-unverified');
  });

  it('carries the last meaningful output line when the run fails', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitOutput('working\nbash: claude: command not found\n');
    h.emitExit({ exitCode: 127, authState: 'disconnected', identity: null });
    expect(h.phase()).toBe('failed');
    expect(h.errorTail()).toBe('bash: claude: command not found');
  });

  it('reads a failure line whose accented letter is split across two output events', async () => {
    const h = harness();
    await h.connect('anthropic');
    const bytes = [...new TextEncoder().encode('working\nbash: città non trovata\n')];
    const cut = bytes.indexOf(0xc3) + 1;
    h.emitBytes(bytes.slice(0, cut));
    h.emitBytes(bytes.slice(cut));
    h.emitExit({ exitCode: 127, authState: 'disconnected', identity: null });
    expect(h.errorTail()).toBe('bash: città non trovata');
  });

  it('reaches success from the poll when the process stays alive', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitOutput(`open ${AUTH_URL}\n`);
    mocks.checkProviderAuth.mockResolvedValue({ state: 'connected', identity: 'a@b.com' });
    await vi.advanceTimersByTimeAsync(4_000);
    expect(h.phase()).toBe('success');
    expect(mocks.invokeProviderLifecycleCancel).toHaveBeenCalledTimes(1);
  });

  it('kills the pty when cancel lands before the run id reaches the store', async () => {
    const h = harness();
    let release: () => void = () => undefined;
    mocks.invokeProviderLifecycleRun.mockImplementationOnce(
      () =>
        new Promise<undefined>((resolve) => {
          release = () => resolve(undefined);
        }),
    );
    const pending = h.connect('anthropic');
    await vi.advanceTimersByTimeAsync(0);
    await h.cancel('anthropic');
    expect(mocks.invokeProviderLifecycleCancel).not.toHaveBeenCalled();

    release();
    await pending;

    expect(h.phase()).toBe('cancelled');
    expect(mocks.invokeProviderLifecycleCancel).toHaveBeenCalledTimes(1);
  });

  it('cancelling stops every timer the run owns', async () => {
    const h = harness();
    await h.connect('anthropic');
    h.emitOutput(`open ${AUTH_URL}\n`);
    await h.cancel('anthropic');
    expect(h.phase()).toBe('cancelled');
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(300_000);
    expect(h.phase()).toBe('cancelled');
    expect(mocks.checkProviderAuth).not.toHaveBeenCalled();
  });
});
