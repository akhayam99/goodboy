import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importStore, STORE_IMPORT_TIMEOUT_MS, type StoryStore } from '../../../storyHarness';
import { summarizerQueues } from '../turnHelpers';
import { createFolderTurnKit } from './testing/createFolderTurnKit';
import { withFolderLease } from './withFolderLease';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../features/chat/turn', async () =>
  (await import('../../../storyHarness')).turnModuleMock(),
);
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/budget/budget', async () =>
  (await import('../../../storyHarness')).budgetModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../storyHarness')).repoModuleMock(),
);
vi.mock('../../../../features/plans/plans', async () =>
  (await import('../../../storyHarness')).plansModuleMock(),
);

let useAppStore: StoryStore;
let kit: ReturnType<typeof createFolderTurnKit>;

beforeAll(async () => {
  useAppStore = await importStore();
  kit = createFolderTurnKit({ useAppStore });
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await kit.reset();
});

afterEach(async () => {
  vi.useRealTimers();
  await vi.waitFor(() => expect(summarizerQueues.size).toBe(0));
});

const HOLDER = 'publish:harborline';

type HoldParams = Readonly<{ run: Parameters<typeof withFolderLease<string>>[0]['run'] }>;

const hold = ({ run }: HoldParams) =>
  withFolderLease({ get: useAppStore.getState, projectId: kit.project.id, holder: HOLDER, run });

describe('withFolderLease', () => {
  it('holds the folder while the work runs and frees it after', async () => {
    const outcome = await hold({
      run: async () => {
        expect(kit.holders.get(kit.root)).toBe(HOLDER);
        return 'published';
      },
    });

    expect(outcome).toEqual({ kind: 'done', value: 'published' });
    expect(kit.holders.size).toBe(0);
  });

  it('answers who writes there and never runs', async () => {
    const agent = await kit.startAgent();
    kit.holders.set(kit.root, agent.agentId);
    const run = vi.fn(async () => 'published');

    expect(await hold({ run })).toEqual({
      kind: 'busy',
      writer: 'Build a page that lists our boats',
    });
    expect(run).not.toHaveBeenCalled();
    expect(kit.holders.get(kit.root)).toBe(agent.agentId);
  });

  it('frees the folder when the work fails', async () => {
    await expect(hold({ run: async () => Promise.reject(new Error('refused')) })).rejects.toThrow(
      'refused',
    );

    expect(kit.holders.size).toBe(0);
  });

  it('renews every 30 seconds, and stops before the next write once it is lost', async () => {
    const answers = [true, false];
    const renewals: Array<string> = [];
    kit.stubInvoke({
      overrides: {
        worktree_write_set_renew: ({ holder }: Readonly<{ holder: string }>) => {
          renewals.push(holder);
          return answers.shift() ?? false;
        },
      },
    });
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const writes: Array<string> = [];

    await expect(
      hold({
        run: async ({ throwIfLost }) => {
          await vi.advanceTimersByTimeAsync(30_000);
          throwIfLost();
          writes.push('commit');
          await vi.advanceTimersByTimeAsync(30_000);
          throwIfLost();
          writes.push('push');
          return 'published';
        },
      }),
    ).rejects.toThrow('Another session took harborline. Retry.');

    expect(writes).toEqual(['commit']);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(renewals).toEqual([HOLDER, HOLDER]);
  });
});
