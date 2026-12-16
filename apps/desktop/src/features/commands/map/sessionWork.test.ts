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
  type PullRequestState,
  type SessionProjectMount,
  type WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { AfterMergeOutcome } from '../../../store/slices/branch-cleanup/types';
import type { MountGithubState } from '../../../store/types';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const AT = brandId<IsoDateTime>({ value: '2026-12-16T09:00:00.000Z' });
const session = aSession({ goal: 'Retry webhooks without double credit', workspaceId: WORKSPACE });
const other = aSession({ goal: 'Check webhook signatures', workspaceId: WORKSPACE });
const project = aProject({ workspaceId: WORKSPACE, name: 'payments-api' });

const mountOf = ({ id, branch }: { readonly id: string; readonly branch: string }) =>
  ({
    mountId: brandId<MountId>({ value: id }),
    sessionId: session.id,
    projectId: project.id,
    mountName: 'payments-api',
    worktreePath: `/work/${id}`,
    lastWorktreePath: null,
    repoRoot: '/work/payments-api',
    branch,
    baseBranch: 'main',
    parallelIndex: 0,
    isAttached: true,
    diskState: 'present',
    revision: 1,
  }) satisfies SessionProjectMount;

const mergedPr = {
  number: 318,
  title: 'Stop retried webhooks posting a second credit',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'merged',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'ak/fix-credit',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: AT,
} satisfies PullRequestState;

const githubOf = ({ mount }: { readonly mount: SessionProjectMount }): MountGithubState => ({
  pr: mergedPr,
  linkedIssues: [],
  fetchedAt: AT,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
  mountId: mount.mountId,
  projectId: project.id,
  revision: 1,
  repository: 'harborline/payments-api',
  host: null,
  branch: mergedPr.headBranch,
  links: [],
  prs: [],
});

const deletedOutcome = {
  kind: 'deleted',
  deleted: {
    id: 'del-1',
    workspaceId: WORKSPACE,
    projectId: project.id,
    sessionId: session.id,
    repoRoot: '/work/payments-api',
    branch: 'ak/fix-credit',
    sha: 'abc123',
    keepRef: 'refs/goodboy/keep/ak-fix-credit',
    onOrigin: false,
    deletedAt: AT,
    restoredAt: null,
  },
} satisfies AfterMergeOutcome;

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const planId = (): string => store.getState().voicePlan?.id ?? '';

describe('session.cleanUpMerged', () => {
  const first = mountOf({ id: 'mount-credit', branch: 'ak/fix-credit' });
  const second = mountOf({ id: 'mount-relay', branch: 'ak/fix-relay' });

  const seedMerged = (): void => {
    store.setState({
      sessionProjectMounts: { [session.id]: [first, second] },
      mountGithub: {
        [first.mountId]: githubOf({ mount: first }),
        [second.mountId]: githubOf({ mount: second }),
      },
    });
  };

  beforeEach(async () => {
    await resetStoryStore();
    store.setState({
      currentWorkspaceId: WORKSPACE,
      sessions: [session, other],
      projects: [project],
      currentSessionId: other.id,
    });
  });

  it('shows a card with the count, writes nothing before yes, then cleans up the named session only', async () => {
    const runAfterMergeCleanup = vi.fn(async (): Promise<AfterMergeOutcome> => deletedOutcome);
    seedMerged();
    store.setState({ runAfterMergeCleanup });

    const step = await runStep({
      step: { commandId: 'session.cleanUpMerged', args: { session: session.id } },
    });

    expect(step?.pending?.kind).toBe('confirm');
    expect(step?.describe).toBe(
      'Clean up 2 merged branches of Retry webhooks without double credit',
    );
    expect(runAfterMergeCleanup).not.toHaveBeenCalled();

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(runAfterMergeCleanup).toHaveBeenCalledTimes(2);
    expect(runAfterMergeCleanup).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: session.id, mountId: first.mountId }),
    );
    expect(runAfterMergeCleanup).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: session.id, mountId: second.mountId }),
    );
  });

  it('writes nothing when the plan is cancelled', async () => {
    const runAfterMergeCleanup = vi.fn(async (): Promise<AfterMergeOutcome> => deletedOutcome);
    seedMerged();
    store.setState({ runAfterMergeCleanup });
    await runStep({ step: { commandId: 'session.cleanUpMerged', args: { session: session.id } } });

    await store.getState().cancelPlan({ planId: planId() });

    expect(runAfterMergeCleanup).not.toHaveBeenCalled();
  });

  it('refuses the yes when the merged branches changed after the card', async () => {
    const runAfterMergeCleanup = vi.fn(async (): Promise<AfterMergeOutcome> => deletedOutcome);
    seedMerged();
    store.setState({ runAfterMergeCleanup });
    await runStep({ step: { commandId: 'session.cleanUpMerged', args: { session: session.id } } });

    store.setState({ sessionProjectMounts: { [session.id]: [first] } });
    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(runAfterMergeCleanup).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('fails in plain words with the reason of the branch that stays, and a retry asks again', async () => {
    const runAfterMergeCleanup = vi.fn(async (): Promise<AfterMergeOutcome> => ({
      kind: 'kept',
      keptBecause: 'ak/fix-credit has unpushed work.',
    }));
    seedMerged();
    store.setState({ runAfterMergeCleanup });
    await runStep({ step: { commandId: 'session.cleanUpMerged', args: { session: session.id } } });

    await store.getState().confirmStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
    expect(store.getState().voicePlan?.steps[0]?.reason).toContain('unpushed work');

    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
  });

  it('fails in plain words when nothing is merged, and a retry never runs without the card', async () => {
    const runAfterMergeCleanup = vi.fn(async (): Promise<AfterMergeOutcome> => deletedOutcome);
    store.setState({ runAfterMergeCleanup, sessionProjectMounts: { [session.id]: [first] } });

    const step = await runStep({
      step: { commandId: 'session.cleanUpMerged', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(runAfterMergeCleanup).not.toHaveBeenCalled();

    seedMerged();
    await store.getState().retryStep({ planId: planId(), stepIndex: 0 });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    expect(runAfterMergeCleanup).not.toHaveBeenCalled();
  });
});

describe('session.rebaseAll and session.abortRebaseAll', () => {
  beforeEach(async () => {
    await resetStoryStore();
    store.setState({
      currentWorkspaceId: WORKSPACE,
      sessions: [session, other],
      projects: [project],
      currentSessionId: other.id,
    });
  });

  it('refuses in plain words when no branch is behind, and writes nothing', async () => {
    const rebaseAll = vi.fn(async () => 'done' as const);
    store.setState({ rebaseAll });

    const step = await runStep({
      step: { commandId: 'session.rebaseAll', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(rebaseAll).not.toHaveBeenCalled();
  });

  it('refuses the abort when no rebase is running', async () => {
    const abortRebaseAll = vi.fn();
    store.setState({ abortRebaseAll });

    const step = await runStep({
      step: { commandId: 'session.abortRebaseAll', args: { session: session.id } },
    });

    expect(step?.status).toBe('failed');
    expect(abortRebaseAll).not.toHaveBeenCalled();
  });
});

describe('the session work commands', () => {
  it('keep every command out of confirm except the clean up', () => {
    const ids = [
      'session.rebaseAll',
      'session.abortRebaseAll',
      'session.editor',
      'session.terminalApp',
      'session.openWorktreeTerminal',
      'session.linkIssue',
    ];

    expect(
      commandMap
        .filter((command) => ids.includes(command.id))
        .map((c) => c.id)
        .sort(),
    ).toEqual([...ids].sort());
  });
});
