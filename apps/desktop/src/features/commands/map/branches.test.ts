vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeletedBranch } from '@goodboy/types';
import { TEST_NOW, aProject, aSession } from '@goodboy/types/testing';
import type { ProjectBranch } from '../../worktree/branchCleanup';
import { branchSelectKey } from '../../storage/components/BranchesSection/branchSelectKey';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const session = aSession({ goal: 'Round rates half to even' });
const project = aProject({ name: 'ledger-core', baseBranch: 'main' });

const BRANCH: ProjectBranch = {
  name: 'hl/feat-rates',
  sha: 'c0ffee1',
  authorEmail: null,
  lastCommitAt: Math.floor(Date.now() / 1000),
  location: 'local-only',
  mergeState: { kind: 'not-merged', ahead: 2 },
  isSafeToDelete: false,
  behind: 0,
};

const KEY = branchSelectKey({ projectId: project.id, branch: BRANCH.name });

const DELETED: DeletedBranch = {
  id: 'deleted-1',
  workspaceId: project.workspaceId,
  projectId: project.id,
  sessionId: session.id,
  repoRoot: project.rootPath,
  branch: BRANCH.name,
  sha: BRANCH.sha,
  keepRef: 'refs/goodboy/deleted/hl/feat-rates',
  onOrigin: false,
  deletedAt: TEST_NOW,
  restoredAt: null,
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [session],
    projects: [project],
    branchScans: {
      [project.id]: {
        status: 'ready',
        scan: { userEmail: null, branches: [BRANCH] },
        goodboy: [{ projectId: project.id, branch: BRANCH.name, sessionId: session.id }],
      },
    },
    loadProjectBranches: vi.fn(async () => undefined),
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], kit };
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

type IdParams = {
  readonly id: string;
};

const byId = ({ id }: IdParams): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

const deleteStep: PlanInputStep = { commandId: 'branch.delete', args: { branch: KEY } };

describe('the branch commands', () => {
  it('delete is confirm and open session runs at once', () => {
    expect(riskOf({ command: byId({ id: 'branch.delete' }) })).toBe('confirm');
    expect(riskOf({ command: byId({ id: 'branch.openSession' }) })).toBe('read');
  });

  it('opens the session that made the branch', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const { step } = await runStep({
      step: { commandId: 'branch.openSession', args: { branch: KEY } },
    });

    expect(step?.status).toBe('done');
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('never checks out a branch with no session: it says so and offers a new session', async () => {
    const navigate = vi.fn();
    store.setState({
      navigate,
      branchScans: {
        [project.id]: {
          status: 'ready',
          scan: { userEmail: null, branches: [BRANCH] },
          goodboy: [],
        },
      },
    });

    const { step } = await runStep({
      step: { commandId: 'branch.openSession', args: { branch: KEY } },
    });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe(
      'No session works on hl/feat-rates. Say "new session on ledger-core" to start one.',
    );
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('branch.delete', () => {
  it('shows the unmerged card, deletes nothing before the yes, then deletes the named branch', async () => {
    const deleteBranches = vi.fn(async () => ({ deleted: [DELETED], kept: [] }));
    store.setState({ deleteBranches });

    const { step } = await runStep({ step: deleteStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Delete hl/feat-rates in ledger-core');
    expect(deleteBranches).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });

    expect(deleteBranches).toHaveBeenCalledWith({
      targets: [
        {
          projectId: project.id,
          branch: BRANCH.name,
          sha: BRANCH.sha,
          sessionId: session.id,
          alsoOrigin: false,
        },
      ],
    });
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('a cancel deletes nothing', async () => {
    const deleteBranches = vi.fn(async () => ({ deleted: [DELETED], kept: [] }));
    store.setState({ deleteBranches });
    await runStep({ step: deleteStep });

    await store.getState().cancelPlan({ planId: livePlanId() });

    expect(deleteBranches).not.toHaveBeenCalled();
  });

  it('fails the step when git keeps the branch, and deletes on the retry after a new yes', async () => {
    store.setState({
      deleteBranches: vi.fn(async () => ({ deleted: [], kept: ['hl/feat-rates moved.'] })),
    });
    await runStep({ step: deleteStep });
    await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    const deleteBranches = vi.fn(async () => ({ deleted: [DELETED], kept: [] }));
    store.setState({ deleteBranches });
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });
    expect(deleteBranches).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });

    expect(deleteBranches).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('restores the deleted branch through the voice undo', async () => {
    const restoreDeletedBranches = vi.fn(async () => undefined);
    store.setState({
      deleteBranches: vi.fn(async () => ({ deleted: [DELETED], kept: [] })),
      restoreDeletedBranches,
    });
    const { kit } = await runStep({ step: deleteStep });
    await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });
    const entryId = voiceTurnListOf({ state: store.getState() })[0]?.id ?? '';

    const isUndone = await store.getState().undoHistoryEntry({ entryId, ports: kit.ports });

    expect(isUndone).toBe(true);
    expect(restoreDeletedBranches).toHaveBeenCalledWith({ ids: [DELETED.id] });
  });

  it('says the branch is gone instead of guessing another', async () => {
    const deleteBranches = vi.fn(async () => ({ deleted: [DELETED], kept: [] }));
    store.setState({ deleteBranches, branchScans: {} });

    const { step } = await runStep({ step: deleteStep });

    expect(step?.status).not.toBe('done');
    expect(deleteBranches).not.toHaveBeenCalled();
  });
});
