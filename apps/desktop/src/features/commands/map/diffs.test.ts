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
  type MountId,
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

const session = aSession({ goal: 'Round rates half to even' });
const other = aSession({ goal: 'Check webhook signatures' });
const PROJECT_ID = nextProjectId();
const MOUNT_ID = brandId<MountId>({ value: 'mount-ledger-core' });
const REMOTE_URL = 'git@github.com:harborline/ledger-core.git';

const MOUNT: SessionProjectMount = {
  mountId: MOUNT_ID,
  sessionId: session.id,
  projectId: PROJECT_ID,
  mountName: 'ledger-core',
  worktreePath: '/w/ledger-core-rates',
  lastWorktreePath: null,
  repoRoot: '/repos/ledger-core',
  branch: 'hl/feat-rates',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

type StatusParams = {
  readonly unpushed: number;
  readonly behind: number;
};

const statusOf = ({ unpushed, behind }: StatusParams): WorktreeStatus => ({
  branch: MOUNT.branch,
  head: 'c0ffee1',
  headSubject: 'Round rates half to even',
  upstream: 'origin/hl/feat-rates',
  upstreamDistance: { kind: 'known', ahead: unpushed, behind: 0 },
  mainDistance: { kind: 'known', ahead: 2, behind },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  inProgress: null,
});

const readStatus = async ({ unpushed, behind }: StatusParams): Promise<void> => {
  stubStoryInvoke({
    worktree_status: () => statusOf({ unpushed, behind }),
    worktree_remote_url: () => REMOTE_URL,
  });
  await ensure({
    key: worktreeStatusKey({ worktreePath: MOUNT.worktreePath, baseBranch: 'main' }),
    worktreePath: MOUNT.worktreePath,
    baseBranch: 'main',
    maxAgeMs: 0,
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
    sessions: [session, other],
    currentSessionId: session.id,
    projects: [aProject({ id: PROJECT_ID, name: 'ledger-core' })],
    sessionProjectMounts: { [session.id]: [MOUNT] },
  });
  await readStatus({ unpushed: 2, behind: 3 });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

const confirm = async (): Promise<void> => {
  await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });
};

const cancel = async (): Promise<void> => {
  await store.getState().cancelPlan({ planId: livePlanId() });
};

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

const pushStep: PlanInputStep = { commandId: 'diff.push', args: { session: session.id } };

describe('the changes commands', () => {
  it.each(['diff.push', 'diff.removeWorktree'])('%s is confirm', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('confirm');
  });

  it.each(['diff.changeBase'])('%s only opens something and runs at once', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('read');
  });

  it('says the status is not read yet instead of acting on a guess', async () => {
    resetWorktreeStatusCache();
    stubStoryInvoke({ worktree_status: () => null, worktree_remote_url: () => REMOTE_URL });
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });

    const step = await runStep({ step: pushStep });

    expect(step?.status).toBe('failed');
    expect(pushBranch).not.toHaveBeenCalled();
  });
});

describe('diff.push', () => {
  it('shows the card, pushes nothing before the yes, then pushes the branch of the named session', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });

    const step = await runStep({ step: pushStep });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe('Push hl/feat-rates');
    expect(pushBranch).not.toHaveBeenCalled();

    await confirm();

    expect(pushBranch).toHaveBeenCalledTimes(1);
    expect(pushBranch).toHaveBeenCalledWith({
      sessionId: session.id,
      mountId: MOUNT_ID,
      mode: 'plain',
    });
  });

  it('a cancel pushes nothing', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });
    await runStep({ step: pushStep });

    await cancel();

    expect(pushBranch).not.toHaveBeenCalled();
  });

  it('refuses the yes when new commits landed after the card', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });
    await runStep({ step: pushStep });

    await readStatus({ unpushed: 5, behind: 3 });
    await confirm();

    expect(pushBranch).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('refuses the yes when another mount on the same branch came in front', async () => {
    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });
    await runStep({ step: pushStep });
    store.setState({
      sessionProjectMounts: {
        [session.id]: [{ ...MOUNT, mountId: brandId<MountId>({ value: 'mount-payments-api' }) }],
      },
    });

    await confirm();

    expect(pushBranch).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.reason).toBe(
      'The branch changed since you saw it. Say it again.',
    );
  });

  it('keeps the branch as it was when the host refuses, and pushes on the retry after a new yes', async () => {
    store.setState({
      pushBranch: vi.fn(async () => ({
        ok: false as const,
        error: 'rejected',
        reason: 'failed' as const,
      })),
    });
    await runStep({ step: pushStep });
    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    const pushBranch = vi.fn(async () => ({ ok: true as const }));
    store.setState({ pushBranch });
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });
    expect(pushBranch).not.toHaveBeenCalled();

    await confirm();

    expect(pushBranch).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });
});

describe('the confirms that act on the project in front', () => {
  it.each(['diff.removeWorktree', 'diff.archiveSession'])(
    '%s acts only on the mount the card was about',
    async (id) => {
      const command = byId({ id });
      const args = { session: session.id };
      const seen = command.seen?.({ args, state: store.getState() });
      const env = voiceTestKit({ store, extra: commandMap, names: {} }).ports.env;
      store.setState({
        sessionProjectMounts: {
          [session.id]: [
            {
              ...MOUNT,
              mountId: brandId<MountId>({ value: 'mount-payments-api' }),
              worktreePath: '/w/payments-api-rates',
            },
          ],
        },
      });

      expect(await command.run({ args, env, ...(seen === undefined ? {} : { seen }) })).toEqual({
        isOk: false,
        reason: 'The branch changed since you saw it. Say it again.',
      });
    },
  );
});

describe('mount.rebase', () => {
  it('rebases the named branch at once, with no undo', async () => {
    const rebaseBranch = vi.fn(async () => 'rebased' as const);
    store.setState({ rebaseBranch });

    const step = await runStep({
      step: { commandId: 'mount.rebase', args: { mount: MOUNT_ID } },
    });

    expect(step?.status).toBe('done');
    expect(rebaseBranch).toHaveBeenCalledWith({ sessionId: session.id, mountId: MOUNT_ID });
    expect(byId({ id: 'mount.rebase' }).undo).toBe('none');
  });

  it('fails in plain words for a branch that is no longer in the session', async () => {
    const rebaseBranch = vi.fn(async () => 'rebased' as const);
    store.setState({ rebaseBranch });

    const step = await runStep({
      step: { commandId: 'mount.rebase', args: { mount: 'mount-gone' } },
    });

    expect(step?.status).toBe('failed');
    expect(rebaseBranch).not.toHaveBeenCalled();
  });
});
