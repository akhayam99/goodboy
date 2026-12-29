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
import { brandId, type IsoDateTime, type MountId, type SessionProjectMount } from '@goodboy/types';
import { aProject, aSession, nextProjectId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const session = aSession({ goal: 'Retry webhooks' });
const PROJECT_ID = nextProjectId();
const OTHER_ID = nextProjectId();
const AT = brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' });

const MOUNT: SessionProjectMount = {
  mountId: brandId<MountId>({ value: 'mount-payments-api' }),
  sessionId: session.id,
  projectId: PROJECT_ID,
  mountName: 'payments-api',
  worktreePath: '/w/payments-api-webhooks',
  lastWorktreePath: null,
  repoRoot: '/repos/payments-api',
  branch: 'fix/webhooks',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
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
    currentSessionId: session.id,
    projects: [
      aProject({ id: PROJECT_ID, name: 'payments-api' }),
      aProject({ id: OTHER_ID, name: 'ledger-core' }),
    ],
    sessionProjectMounts: { [session.id]: [MOUNT] },
  });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

describe('the project commands', () => {
  it('opens the session of the named folder for the remove check', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'project.detach', args: { session: session.id, project: PROJECT_ID } },
    });

    expect(step?.describe).toBe('Open the remove check for payments-api in Retry webhooks');
    expect(step?.status).toBe('done');
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('opens a second branch of a project beside the first', async () => {
    const forkMount = vi.fn(async () => ({
      ...MOUNT,
      id: brandId<MountId>({ value: 'mount-retry-cap' }),
      branch: 'ak/retry-cap',
      repoSlug: null,
      createdAt: AT,
      updatedAt: AT,
    }));
    stubStoryInvoke({ worktree_list_branch_names: ['main', 'fix/webhooks'] });
    store.setState({ forkMount, loadSessionMounts: async () => [] });

    const step = await runStep({
      step: {
        commandId: 'project.newBranch',
        args: { session: session.id, project: PROJECT_ID, branch: 'retry-cap' },
      },
    });

    expect(step?.describe).toBe('Open the branch retry-cap of payments-api in Retry webhooks');
    expect(step?.status).toBe('done');
    expect(forkMount).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: PROJECT_ID, branch: 'retry-cap' }),
    );
  });

  it('opens no branch of a project that is not in the session', async () => {
    const forkMount = vi.fn();
    store.setState({ forkMount });

    const step = await runStep({
      step: {
        commandId: 'project.newBranch',
        args: { session: session.id, project: OTHER_ID, branch: 'retry-cap' },
      },
    });

    expect(step?.status).toBe('failed');
    expect(forkMount).not.toHaveBeenCalled();
  });

  it('refuses a folder that is not in the session and moves nothing', async () => {
    const navigate = vi.fn();
    store.setState({ navigate });

    const step = await runStep({
      step: { commandId: 'project.detach', args: { session: session.id, project: OTHER_ID } },
    });

    expect(step?.status).toBe('failed');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('the plan part commands', () => {
  it('refuses a plan that does not exist', async () => {
    const step = await runStep({
      step: { commandId: 'planPart.open', args: { plan: 'plan-missing', part: 2 } },
    });

    expect(step?.status).toBe('failed');
  });
});

describe('project.describe', () => {
  it('writes the description that was said, and undo puts the old one back', async () => {
    const describeProject = vi.fn(async () => undefined);
    store.setState((state) => ({
      describeProject,
      projects: state.projects.map((project) =>
        project.id === OTHER_ID ? { ...project, description: 'Old words' } : project,
      ),
    }));
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      utterance: 'set the description of ledger-core to the payout engine',
      ports: kit.ports,
      steps: [
        { commandId: 'project.describe', args: { project: OTHER_ID, text: 'the payout engine' } },
      ],
    });

    const step = store.getState().voicePlan?.steps[0];
    expect(step?.status).toBe('done');
    expect(describeProject).toHaveBeenCalledWith({
      projectId: OTHER_ID,
      description: 'the payout engine',
    });
    expect(step?.inverse).toEqual({
      commandId: 'project.describe',
      args: { project: OTHER_ID, text: 'Old words' },
    });
  });
});
