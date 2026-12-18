// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import type { GetFn } from '../types';
import { SETUP_TIMEOUT_MS, runMountSetup } from './runMountSetup';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('runMountSetup', () => {
  it('stops the install when it outlasts the limit and reports the timeout', async () => {
    const cancelScript = vi.fn(async () => undefined);
    const get = (() => ({
      runDiscoveredScript: () => new Promise(() => undefined),
      cancelScript,
      reportError: vi.fn(),
    })) as unknown as GetFn;

    const pending = runMountSetup({ get, sessionId: SESSION, mountId: MOUNT })({
      command: 'pnpm install --frozen-lockfile',
      cwd: '/work/harborline/ledger-core',
    });
    await vi.advanceTimersByTimeAsync(SETUP_TIMEOUT_MS);

    expect(await pending).toEqual({ exitCode: -1, output: 'it took longer than 10 minutes' });
    expect(cancelScript).toHaveBeenCalledWith(SESSION, `setup:${MOUNT}`);
  });
});
