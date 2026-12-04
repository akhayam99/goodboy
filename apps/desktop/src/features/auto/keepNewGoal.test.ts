import { brandId, type SessionId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const upsertContextSlot = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../test/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../test/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../test/storyHarness')).dbModuleMock({ upsertContextSlot }),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../test/storyHarness')).dbLibModuleMock(),
);

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../test/storyHarness';
import { keepNewGoal } from './keepNewGoal';

const SESSION = brandId<SessionId>({ value: 'session-lead' });
const OLD_GOAL = 'Pause a subscription in payments-api';
const NEW_GOAL = 'Add invoices to Harborline.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

describe('keepNewGoal', () => {
  beforeEach(async () => {
    upsertContextSlot.mockReset();
    upsertContextSlot.mockResolvedValue(undefined);
    await resetStoryStore();
    useAppStore.setState({
      sessionSlots: { [SESSION]: [{ key: 'goal', value: OLD_GOAL, enabled: true }] },
      dismissedNewGoals: {},
    });
  });

  it('writes the goal as the summarizer and remembers that the offer was dismissed', async () => {
    await keepNewGoal({ sessionId: SESSION, goal: NEW_GOAL });

    expect(upsertContextSlot).toHaveBeenCalledWith(
      expect.anything(),
      SESSION,
      { key: 'goal', value: NEW_GOAL, enabled: true },
      'summarizer',
    );
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: 'goal', value: NEW_GOAL, enabled: true },
    ]);
    expect(useAppStore.getState().dismissedNewGoals[SESSION]).toBe(NEW_GOAL);
  });

  it('keeps the old goal and the offer when the write fails', async () => {
    upsertContextSlot.mockRejectedValueOnce(new Error('disk full'));

    await expect(keepNewGoal({ sessionId: SESSION, goal: NEW_GOAL })).rejects.toThrow('disk full');

    expect(useAppStore.getState().sessionSlots[SESSION]?.[0]?.value).toBe(OLD_GOAL);
    expect(useAppStore.getState().dismissedNewGoals[SESSION]).toBeUndefined();
  });
});
