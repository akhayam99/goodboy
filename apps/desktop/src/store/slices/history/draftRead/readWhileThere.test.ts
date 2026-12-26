import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../storyHarness';
import { seedLiveHistory } from '../../../../features/history/testing/seedLiveHistory';
import { LEDGER_COMMITS } from '../../../../features/history/testing/ledgerFixture';
import { createHistorySlice } from '..';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../storyHarness')).dbModuleMock({
    getDraftHistoryPlan: vi.fn(async () => null),
  }),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).dbLibModuleMock(),
);

const GONE = 'This branch is no longer in the session.';

let store: StoryStore;
let fixture: ReturnType<typeof seedLiveHistory>;
const commits = vi.fn();

const freshSlice = () => createHistorySlice({ set: store.setState, get: store.getState });

const takeBranchAway = (): void =>
  store.setState({
    sessionProjectMounts: { [fixture.input.sessionId]: [] },
    sessionMounts: { [fixture.input.sessionId]: [] },
  });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fixture = seedLiveHistory({ store });
  commits.mockReset();
  stubStoryInvoke({ worktree_commits: commits, history_graph: () => null });
});

describe('the history a page reads when it opens', () => {
  it('is dropped in silence when the branch goes away while its code loads', async () => {
    const read = freshSlice().loadHistoryDraft(fixture.input);
    takeBranchAway();

    await expect(read).resolves.toBeUndefined();

    expect(commits).not.toHaveBeenCalled();
  });

  it('predicts nothing when the branch goes away right after the read', async () => {
    const predict = vi.fn();
    stubStoryInvoke({
      worktree_commits: () => LEDGER_COMMITS,
      history_graph: () => null,
      history_plan_predict: predict,
    });
    await freshSlice().loadHistoryDraft(fixture.input);
    const draft = () => store.getState().historyDrafts[fixture.input.mountId];
    expect(draft()?.isPredicting).toBe(true);

    takeBranchAway();

    await vi.waitFor(() => expect(draft()?.isPredicting).toBe(false));
    expect(predict).not.toHaveBeenCalled();
  });

  it('tells when the branch was already gone', async () => {
    takeBranchAway();

    await expect(freshSlice().loadHistoryDraft(fixture.input)).rejects.toThrow(GONE);
  });

  it('tells a press that finds its branch gone', async () => {
    const press = freshSlice().syncBranchWithRemote(fixture.input);
    takeBranchAway();

    await expect(press).rejects.toThrow(GONE);
  });
});
