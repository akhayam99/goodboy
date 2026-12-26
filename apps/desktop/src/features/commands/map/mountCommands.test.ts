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
import {
  brandId,
  type IsoDateTime,
  type MountId,
  type SessionMountView,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
import { aProject, aSession, nextProjectId } from '@goodboy/types/testing';
import {
  ensure,
  resetWorktreeStatusCache,
  worktreeStatusKey,
} from '../../../store/runtime/worktreeStatuses/cache';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const session = aSession({ goal: 'Retry webhooks' });
const PROJECT_ID = nextProjectId();
const MOUNT_ID = brandId<MountId>({ value: 'mount-payments-api' });
const REMOTE_URL = 'git@github.com:northwind/payments-api.git';

const MOUNT: SessionProjectMount = {
  mountId: MOUNT_ID,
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

type StatusParams = {
  readonly unpushed: number;
};

const statusOf = ({ unpushed }: StatusParams): WorktreeStatus => ({
  branch: MOUNT.branch,
  head: 'c0ffee1',
  headSubject: 'Retry webhooks',
  upstream: 'origin/fix/webhooks',
  upstreamDistance: { kind: 'known', ahead: unpushed, behind: 0 },
  mainDistance: { kind: 'known', ahead: 2, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
});

const readStatus = async ({ unpushed }: StatusParams): Promise<void> => {
  stubStoryInvoke({
    worktree_status: () => statusOf({ unpushed }),
    worktree_remote_url: () => REMOTE_URL,
  });
  await ensure({
    key: worktreeStatusKey({ worktreePath: MOUNT.worktreePath, baseBranch: 'main' }),
    worktreePath: MOUNT.worktreePath,
    baseBranch: 'main',
    maxAgeMs: 0,
  });
};

const moveStatus = ({ unpushed }: StatusParams): void => {
  stubStoryInvoke({
    worktree_status: () => statusOf({ unpushed }),
    worktree_remote_url: () => REMOTE_URL,
  });
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  store.setState({
    sessions: [session],
    currentSessionId: session.id,
    currentWorkspaceId: session.workspaceId,
    projects: [aProject({ id: PROJECT_ID, name: 'payments-api' })],
    sessionProjectMounts: { [session.id]: [MOUNT] },
  });
  await readStatus({ unpushed: 2 });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return { step: store.getState().voicePlan?.steps[0], ports: kit.ports };
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

const stepNow = () => store.getState().voicePlan?.steps[0];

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

const pushStep: PlanInputStep = { commandId: 'mount.push', args: { mount: MOUNT_ID } };

describe('the branch commands', () => {
  it.each([
    'mount.push',
    'mount.createPullRequest',
    'mount.createDraft',
    'mount.abortRebase',
    'mount.close',
    'mount.forget',
    'mount.cleanUp',
    'mount.resolveRebaseWithAuto',
  ])('%s is confirm', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('confirm');
  });
});

describe('mount.createDraft', () => {
  const draftStep: PlanInputStep = { commandId: 'mount.createDraft', args: { mount: MOUNT_ID } };

  it('asks once, then makes a draft with the words of the commits through the one action', async () => {
    const createPrForSession = vi.fn(async () => ({ number: 42, url: null }));
    store.setState({ createPrForSession });
    stubStoryInvoke({
      worktree_status: () => statusOf({ unpushed: 2 }),
      worktree_remote_url: () => REMOTE_URL,
      worktree_commits: () => [{ subject: 'Retry webhooks once', timestamp: 1 }],
    });

    const { step } = await runStep({ step: draftStep });

    expect(step?.pending?.kind === 'confirm' ? step.pending.text : '').toBe(
      'Push and create a draft pull request for fix/webhooks',
    );
    expect(createPrForSession).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.status).toBe('done');
    expect(createPrForSession).toHaveBeenCalledTimes(1);
    expect(createPrForSession).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: session.id,
        mountId: MOUNT_ID,
        title: 'Retry webhooks once',
        draft: true,
      }),
    );
  });

  it('makes nothing when the branch moved after the question, and says why a create failed', async () => {
    const createPrForSession = vi.fn(async () => {
      throw new Error('No GitHub repository is linked to this mount.');
    });
    store.setState({ createPrForSession });
    await runStep({ step: draftStep });
    moveStatus({ unpushed: 5 });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });
    expect(stepNow()?.status).toBe('failed');
    expect(createPrForSession).not.toHaveBeenCalled();

    await readStatus({ unpushed: 5 });
    stubStoryInvoke({
      worktree_status: () => statusOf({ unpushed: 5 }),
      worktree_remote_url: () => REMOTE_URL,
      worktree_commits: () => [],
    });
    await runStep({ step: draftStep });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });
    expect(stepNow()?.reason).toContain('No GitHub repository');
  });
});

describe('mount.push', () => {
  it('shows the card, pushes nothing before the yes, then pushes the named branch', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });

    const { step } = await runStep({ step: pushStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Push fix/webhooks');
    expect(pushBranch).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(pushBranch).toHaveBeenCalledTimes(1);
    expect(pushBranch).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: session.id, mountId: MOUNT_ID }),
    );
  });

  it('pushes nothing when the plan is cancelled', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });
    await runStep({ step: pushStep });

    await store.getState().cancelPlan({ planId: planId() });

    expect(pushBranch).not.toHaveBeenCalled();
  });

  it('reads the git status again at the yes and refuses when new commits landed after the card', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });
    await runStep({ step: pushStep });

    moveStatus({ unpushed: 5 });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(pushBranch).not.toHaveBeenCalled();
    expect(stepNow()?.status).toBe('failed');
    expect(stepNow()?.reason).toBe('fix/webhooks changed since you asked. Nothing was done.');
  });

  it('refuses the yes when the branch was pushed elsewhere after the card', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });
    await runStep({ step: pushStep });

    moveStatus({ unpushed: 0 });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(pushBranch).not.toHaveBeenCalled();
    expect(stepNow()?.status).toBe('failed');
  });

  it('fails in plain words when the host refuses, and asks again on retry', async () => {
    store.setState({
      pushBranch: vi.fn(async () => ({
        ok: false as const,
        error: 'rejected',
        reason: 'failed' as const,
      })),
    });
    await runStep({ step: pushStep });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.status).toBe('failed');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(stepNow()?.pending?.kind).toBe('confirm');
  });
});

describe('mount.forget', () => {
  const removed: SessionMountView = {
    id: MOUNT_ID,
    sessionId: session.id,
    projectId: PROJECT_ID,
    worktreePath: null,
    lastWorktreePath: MOUNT.worktreePath,
    branch: MOUNT.branch,
    baseBranch: 'main',
    parallelIndex: 0,
    mountName: 'payments-api',
    repoSlug: null,
    isAttached: false,
    diskState: 'present',
    revision: 1,
    createdAt: brandId<IsoDateTime>({ value: '2026-12-16T09:00:00.000Z' }),
    updatedAt: brandId<IsoDateTime>({ value: '2026-12-16T09:00:00.000Z' }),
    repoRoot: MOUNT.repoRoot,
  };

  it('asks first, then unmounts the named branch, and the undo brings the row back', async () => {
    const forgetMount = vi.fn(async () => ({ removed, keptPath: null }));
    const restoreMountRow = vi.fn(async () => true);
    store.setState({
      sessionMounts: { [session.id]: [removed] },
      forgetMount,
      restoreMountRow,
    });

    const { step, ports } = await runStep({
      step: { commandId: 'mount.forget', args: { mount: MOUNT_ID } },
    });

    expect(step?.pending?.kind).toBe('confirm');
    expect(forgetMount).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(forgetMount).toHaveBeenCalledWith({ sessionId: session.id, mountId: MOUNT_ID });

    await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports,
    });

    expect(restoreMountRow).toHaveBeenCalledWith({ mount: removed });
  });

  it('unmounts nothing when the plan is cancelled', async () => {
    const forgetMount = vi.fn(async () => ({ removed, keptPath: null }));
    store.setState({ sessionMounts: { [session.id]: [removed] }, forgetMount });
    await runStep({ step: { commandId: 'mount.forget', args: { mount: MOUNT_ID } } });

    await store.getState().cancelPlan({ planId: planId() });

    expect(forgetMount).not.toHaveBeenCalled();
  });
});

describe('the open commands', () => {
  it('opens a terminal in the named branch at once', async () => {
    const openMountTerminal = vi.fn();
    store.setState({ openMountTerminal });

    await runStep({ step: { commandId: 'mount.openTerminal', args: { mount: MOUNT_ID } } });

    expect(stepNow()?.status).toBe('done');
    expect(openMountTerminal).toHaveBeenCalledWith(session.id, MOUNT.worktreePath);
  });
});
