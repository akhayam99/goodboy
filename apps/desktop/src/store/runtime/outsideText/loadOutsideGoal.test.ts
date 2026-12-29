import { describe, expect, it } from 'vitest';
import type { SessionId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { loadOutsideGoal } from './loadOutsideGoal';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

type GetParams = {
  readonly status: 'loaded' | 'failed';
};

const getOf =
  ({ status }: GetParams) =>
  () => ({
    ensureSessionSlots: async () => [],
    sessionSlotsLoad: { [SESSION_ID]: status },
  });

describe('loadOutsideGoal', () => {
  it('says there is no outside text when the session was read and has none', async () => {
    expect(
      await loadOutsideGoal({ get: getOf({ status: 'loaded' }), sessionId: SESSION_ID }),
    ).toBeNull();
  });

  it('never reads a failed load as no outside text', async () => {
    await expect(
      loadOutsideGoal({ get: getOf({ status: 'failed' }), sessionId: SESSION_ID }),
    ).rejects.toThrow("Couldn't read the goal of this session");
  });
});
