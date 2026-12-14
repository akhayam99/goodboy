vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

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

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type AuthAnswer = {
  readonly state: 'connected' | 'disconnected' | 'unknown';
  readonly identity: string | null;
};

const CONNECTED: AuthAnswer = {
  state: 'connected',
  identity: 'ada@harborline.dev',
};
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
      downStreak: 0,
      checkedAt: Date.now(),
    });
  });

  it('spends no model call: only status, sign-in and usage commands run', async () => {
    await check();

    const names = new Set(storySpies.tauriInvoke.mock.calls.map(([name]) => String(name)));
    expect([...names].filter((name) => !ALLOWED_COMMANDS.has(name))).toEqual([]);
  });

  it('reads signed-out and counts the checks that found it down', async () => {
    cursorAuth = () => SIGNED_OUT;

    await check();
    await check();

    expect(availabilityOf('cursor')).toMatchObject({ state: 'signed-out', downStreak: 2 });
  });

  it('flips back to available and resets the streak when the provider recovers', async () => {
    cursorAuth = () => SIGNED_OUT;
    await check();
    await check();
    expect(availabilityOf('cursor')?.state).toBe('signed-out');

    cursorAuth = () => CONNECTED;
    await check();

    expect(availabilityOf('cursor')).toMatchObject({ state: 'available', downStreak: 0 });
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
});
