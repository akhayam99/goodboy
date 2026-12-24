vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

import { brandId, type IsoDateTime } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import type { AuthState } from '../../../features/providers/providers';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { selectCandidateInputs } from '../../runtime/models/selectCandidateInputs';
import { applyProviderHealthAction } from './applyProviderHealthAction';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type AuthAnswer = Pick<AuthState, 'state' | 'identity' | 'verified'>;

const CONNECTED: AuthAnswer = {
  state: 'connected',
  identity: 'ada@harborline.dev',
};
const CONNECTED_FROM_DISK: AuthAnswer = { ...CONNECTED, verified: false };
const SIGNED_OUT: AuthAnswer = { state: 'disconnected', identity: null };

const okStatus = (id: string) => ({
  id,
  binary: id,
  available: true,
  version: '1.0.0',
  error: null,
});

const ALLOWED_COMMANDS = new Set([
  'refresh_provider_status',
  'refresh_cursor_status',
  'refresh_codex_status',
  'refresh_gemini_status',
  'refresh_copilot_status',
  'refresh_opencode_status',
  'check_provider_auth',
  'log_provider_standing',
  'claude_usage_probe',
  'codex_rate_limits_probe',
  'codex_rate_limits_latest',
]);

let cursorAuth: () => Promise<AuthAnswer> | AuthAnswer;

const install = () => {
  stubStoryInvoke({
    refresh_provider_status: () => okStatus('anthropic'),
    refresh_cursor_status: () => okStatus('cursor'),
    refresh_codex_status: () => okStatus('codex'),
    refresh_gemini_status: () => okStatus('gemini'),
    refresh_copilot_status: () => okStatus('copilot'),
    refresh_opencode_status: () => okStatus('opencode'),
    check_provider_auth: (args: unknown) =>
      isRecord(args) && args['providerId'] === 'cursor' ? cursorAuth() : CONNECTED,
    log_provider_standing: null,
  });
};

const availabilityOf = (providerId: 'cursor' | 'anthropic') =>
  useAppStore.getState().providerAvailability[providerId];

const check = () => useAppStore.getState().checkProviderAvailability();

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-10-10T10:00:00Z'));
  cursorAuth = () => CONNECTED;
  install();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('checkProviderAvailability', () => {
  it('starts with no answer and reads available once a provider is confirmed', async () => {
    expect(availabilityOf('cursor')).toBeUndefined();

    await check();

    expect(availabilityOf('cursor')).toMatchObject({
      state: 'available',
      nextCheckAt: Date.now() + 15 * 60_000,
      checkedAt: Date.now(),
    });
  });

  it('spends no model call: only status, sign-in and usage commands run', async () => {
    await check();

    const names = new Set(storySpies.tauriInvoke.mock.calls.map(([name]) => String(name)));
    expect([...names].filter((name) => !ALLOWED_COMMANDS.has(name))).toEqual([]);
  });

  it('reads signed-out and sets no next check, so no timer runs for it', async () => {
    cursorAuth = () => SIGNED_OUT;

    await check();

    expect(availabilityOf('cursor')).toMatchObject({ state: 'signed-out', nextCheckAt: null });
  });

  it('flips back to available when a sign-in refresh sees the provider again', async () => {
    cursorAuth = () => SIGNED_OUT;
    await check();
    expect(availabilityOf('cursor')?.state).toBe('signed-out');

    cursorAuth = () => CONNECTED;
    await useAppStore.getState().refreshProviders({ isFresh: true });

    expect(availabilityOf('cursor')).toMatchObject({ state: 'available' });
  });

  it('schedules one probe at the reset time plus a margin for a provider out of quota', async () => {
    const resetsAt = brandId<IsoDateTime>({
      value: new Date(Date.now() + 60 * 60_000).toISOString(),
    });
    useAppStore.setState({
      providerLimits: {
        anthropic: {
          providerId: 'anthropic',
          plan: null,
          status: 'reached',
          windows: [
            { kind: 'fiveHour', model: null, status: 'reached', usedFraction: 1, resetsAt },
          ],
          observedAt: brandId<IsoDateTime>({ value: new Date(Date.now() - 60_000).toISOString() }),
        },
      },
    });

    useAppStore.getState().markProviderFailure({ providerId: 'anthropic', failure: 'usage_limit' });

    expect(availabilityOf('anthropic')).toMatchObject({
      state: 'quota',
      nextCheckAt: Date.parse(resetsAt) + 30_000,
    });
  });

  it('uses the healthy cadence for a rate limit with no known reset time', () => {
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'rate_limit' });

    expect(availabilityOf('cursor')).toMatchObject({
      state: 'rate-limited',
      nextCheckAt: Date.now() + 15 * 60_000,
    });
  });

  it('never checks a down provider faster than the healthy cadence', () => {
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'unreachable' });

    expect(availabilityOf('cursor')).toMatchObject({
      state: 'down',
      nextCheckAt: Date.now() + 15 * 60_000,
    });
  });

  it('does not probe before routing while the state is younger than 5 minutes', async () => {
    await check();
    const before = storySpies.tauriInvoke.mock.calls.length;

    vi.setSystemTime(Date.now() + 4 * 60_000);
    await useAppStore.getState().ensureFreshAvailability();

    expect(storySpies.tauriInvoke.mock.calls.length).toBe(before);
  });

  it('runs one fresh check before routing once the state is older than 5 minutes', async () => {
    await check();
    const before = storySpies.tauriInvoke.mock.calls.length;

    vi.setSystemTime(Date.now() + 6 * 60_000);
    await useAppStore.getState().ensureFreshAvailability();

    expect(storySpies.tauriInvoke.mock.calls.length).toBeGreaterThan(before);
    expect(availabilityOf('cursor')?.checkedAt).toBe(Date.now());
  });

  it('drops the answer of an older check when a newer one has started', async () => {
    let release: () => void = () => undefined;
    const settled = useAppStore.getState().refreshProviders;
    const calls = { count: 0 };
    useAppStore.setState({
      refreshProviders: async () => {
        calls.count += 1;
        if (calls.count === 1) {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
          return;
        }
        await settled();
      },
    });
    const slow = check();
    await vi.waitFor(() => expect(calls.count).toBe(1));
    const fast = check();
    await fast;
    const appliedAt = availabilityOf('cursor')?.checkedAt;
    expect(appliedAt).toBe(Date.now());

    vi.setSystemTime(Date.now() + 60_000);
    release();
    await slow;

    expect(availabilityOf('cursor')?.checkedAt).toBe(appliedAt);
  });
});

describe('markProviderFailure', () => {
  it('marks a provider at once, without waiting for a check', () => {
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'usage_limit' });

    expect(availabilityOf('cursor')?.state).toBe('quota');
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith(
      expect.stringContaining('check_provider_auth'),
      expect.anything(),
    );
  });

  it('lets the mark lapse after its hold, so the next check can clear it', async () => {
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'unreachable' });
    expect(availabilityOf('cursor')?.state).toBe('down');

    vi.setSystemTime(Date.now() + 130_000);
    await check();

    expect(availabilityOf('cursor')?.state).toBe('available');
  });

  it('keeps a sign-in failure past its hold while the check does not see a sign-in', async () => {
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'authentication' });
    cursorAuth = () => ({ state: 'unknown', identity: null });

    vi.setSystemTime(Date.now() + 130_000);
    await check();
    expect(availabilityOf('cursor')?.state).toBe('signed-out');

    vi.setSystemTime(Date.now() + 60 * 60_000);
    await check();
    expect(availabilityOf('cursor')?.state).toBe('signed-out');

    applyProviderHealthAction({
      set: useAppStore.setState,
      get: useAppStore.getState,
      providerId: 'cursor',
      action: { type: 'signed_in', at: Date.now() },
    });
    expect(availabilityOf('cursor')).toMatchObject({ failure: null, state: 'unknown' });
  });

  it('keeps a sign-in failure when the standing is connected from history but the check proved nothing', async () => {
    await check();
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'authentication' });
    cursorAuth = () => ({ state: 'unknown', identity: null });

    vi.setSystemTime(Date.now() + 130_000);
    await check();
    expect(availabilityOf('cursor')).toMatchObject({ state: 'signed-out' });

    cursorAuth = () => ({ state: 'disconnected', identity: null });
    vi.setSystemTime(Date.now() + 130_000);
    await check();
    expect(availabilityOf('cursor')).toMatchObject({ state: 'signed-out' });
    expect(availabilityOf('cursor')?.failure?.failure).toBe('authentication');
  });

  it('clears a sign-in failure when a check sees the provider connected after a sign-in outside the app', async () => {
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'authentication' });
    expect(availabilityOf('cursor')?.state).toBe('signed-out');

    vi.setSystemTime(Date.now() + 130_000);
    await check();

    expect(availabilityOf('cursor')).toMatchObject({ state: 'available', failure: null });
  });

  it('keeps a sign-in failure when the check only read a saved sign-in the service never confirmed', async () => {
    cursorAuth = () => CONNECTED_FROM_DISK;
    await check();
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'authentication' });

    vi.setSystemTime(Date.now() + 130_000);
    await check();
    vi.setSystemTime(Date.now() + 60 * 60_000);
    await check();

    expect(availabilityOf('cursor')).toMatchObject({ state: 'signed-out' });
  });

  it('clears it when the same check saw the provider signed out and then signed in', async () => {
    cursorAuth = () => CONNECTED_FROM_DISK;
    await check();
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'authentication' });
    cursorAuth = () => SIGNED_OUT;
    vi.setSystemTime(Date.now() + 130_000);
    await check();
    vi.setSystemTime(Date.now() + 11_000);
    await check();
    expect(availabilityOf('cursor')).toMatchObject({ state: 'signed-out' });

    cursorAuth = () => CONNECTED_FROM_DISK;
    vi.setSystemTime(Date.now() + 60_000);
    await check();

    expect(availabilityOf('cursor')).toMatchObject({ state: 'available', failure: null });
  });

  it('leaves the provider out of new work until a sign in, and keeps the order of the others', async () => {
    cursorAuth = () => CONNECTED_FROM_DISK;
    await check();
    const routable = () => autoRoutableProviders({ providers: useAppStore.getState().providers });
    const before = routable();
    expect(before).toContain('cursor');

    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'authentication' });
    expect(routable()).toEqual(before.filter((id) => id !== 'cursor'));

    vi.setSystemTime(Date.now() + 130_000);
    await check();
    expect(routable()).toEqual(before.filter((id) => id !== 'cursor'));

    applyProviderHealthAction({
      set: useAppStore.setState,
      get: useAppStore.getState,
      providerId: 'cursor',
      action: { type: 'signed_in', at: Date.now() },
    });
    expect(routable()).toEqual(before);
  });

  it('names the provider signed out in the list the choice reads', async () => {
    await check();
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'authentication' });

    const inputs = selectCandidateInputs({
      state: useAppStore.getState(),
      nowMs: Date.now(),
      turns: [],
    });

    expect(inputs.signedOut).toEqual(['cursor']);
    expect(inputs.breakerOpen).toEqual([]);
  });

  it('keeps the time of the last real check, so a run failure is not counted as a check', async () => {
    await check();
    const checkedAt = availabilityOf('cursor')?.checkedAt;

    vi.setSystemTime(Date.now() + 60_000);
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'unreachable' });
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'unreachable' });

    expect(availabilityOf('cursor')).toMatchObject({ state: 'down', checkedAt });
  });

  it('stays unavailable until the reported reset of a usage limit that sent no usage ring', async () => {
    await check();
    useAppStore.setState({
      providerCooldowns: { cursor: Date.now() + 45 * 60_000 },
    });
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'usage_limit' });

    vi.setSystemTime(Date.now() + 10 * 60_000);
    await check();

    expect(availabilityOf('cursor')).toMatchObject({
      state: 'quota',
      nextCheckAt: Date.now() + 35 * 60_000 + 30_000,
    });

    vi.setSystemTime(Date.now() + 36 * 60_000);
    await check();

    expect(availabilityOf('cursor')?.state).toBe('available');
  });
});

describe('check again from the provider page', () => {
  it('recomputes the availability at once, clearing a mark that has run out', async () => {
    useAppStore.getState().markProviderFailure({ providerId: 'cursor', failure: 'unreachable' });
    vi.setSystemTime(Date.now() + 130_000);
    expect(availabilityOf('cursor')?.state).toBe('down');

    await useAppStore.getState().checkProviderAvailability({ isFresh: true });

    expect(availabilityOf('cursor')?.state).toBe('available');
  });
});
