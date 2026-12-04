import { brandId, type SessionId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const upsertContextSlot = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../test/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../test/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../test/storyHarness')).dbModuleMock({ upsertContextSlot }),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../test/storyHarness')).dbLibModuleMock(),
);

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../test/storyHarness';
import { lockLeadHeading } from './lockLeadHeading';

const SESSION = brandId<SessionId>({ value: 'session-lead' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('lockLeadHeading', () => {
  beforeEach(async () => {
    upsertContextSlot.mockReset();
    upsertContextSlot.mockResolvedValue(undefined);
    await resetStoryStore();
    useAppStore.setState({ sessionSlots: { [SESSION]: [] } });
  });

  it('stores the heading as the user and keeps the ones already locked', async () => {
    await lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' });
    await lockLeadHeading({ sessionId: SESSION, heading: 'Failed' });

    expect(upsertContextSlot).toHaveBeenLastCalledWith(
      expect.anything(),
      SESSION,
      { key: 'lead_locked_headings', value: 'Constraints,Failed', enabled: true },
      'user',
    );
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: 'lead_locked_headings', value: 'Constraints,Failed', enabled: true },
    ]);
  });

  it('writes nothing for a heading that is already locked', async () => {
    await lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' });
    upsertContextSlot.mockClear();

    await lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' });

    expect(upsertContextSlot).not.toHaveBeenCalled();
  });

  it('leaves the store alone when the write fails', async () => {
    upsertContextSlot.mockRejectedValueOnce(new Error('disk full'));

    await expect(lockLeadHeading({ sessionId: SESSION, heading: 'Constraints' })).rejects.toThrow(
      'disk full',
    );

    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([]);
  });
});
