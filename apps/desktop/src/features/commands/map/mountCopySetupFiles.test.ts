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
  type SessionMountView,
  type WorkspaceId,
  type WorktreeInspection,
} from '@goodboy/types';
import { TEST_NOW, aProject, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { toProjectMounts } from '../../../store/slices/project-mounts/mountViews';
import { bindTarget } from '../../actions/registry';
import type { ActionEnv, ObjectTarget } from '../../actions/types';
import type { CarryOutcome } from '../../worktree/carryOutcome';
import type { AnyVoiceCommand } from '../voiceCommand';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Retry webhooks', workspaceId: WORKSPACE });
const project = aProject({
  workspaceId: WORKSPACE,
  name: 'payments-api',
  rootPath: '/work/payments-api',
});
const TREE = '/work/trees/retry-webhook';
const LINE = 'Copied .env.local into payments-api/retry-webhook. 1 file was already there.';

type ViewParams = {
  readonly id?: string;
  readonly branch?: string;
  readonly worktreePath?: string | null;
};

const viewOf = ({
  id = 'mount-retry',
  branch = 'retry-webhook',
  worktreePath = TREE,
}: ViewParams = {}): SessionMountView => ({
  id: brandId<MountId>({ value: id }),
  sessionId: session.id,
  projectId: project.id,
  worktreePath,
  lastWorktreePath: null,
  branch,
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: 'payments-api',
  repoSlug: null,
  isAttached: worktreePath !== null,
  diskState: 'present',
  revision: 1,
  repoRoot: project.rootPath,
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
});

type WorldParams = {
  readonly views?: ReadonlyArray<SessionMountView>;
  readonly carry?: string | null;
  readonly inspection?: WorktreeInspection;
  readonly outcomes?: ReadonlyArray<CarryOutcome>;
};

const COPIED: ReadonlyArray<CarryOutcome> = [
  { path: '.env.local', status: 'copied', isSecret: true, keptOut: [] },
  { path: '.env', status: 'skipped-exists', isSecret: true, keptOut: [] },
];

const REGISTERED: WorktreeInspection = {
  kind: 'registered',
  path: TREE,
  isMain: false,
  isLocked: false,
  lockReason: null,
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

const showToast = vi.fn();

const env: ActionEnv = {
  getState: () => store.getState(),
  showToast,
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
};

const seed = ({
  views = [viewOf()],
  carry = '[".env",".env.local"]',
  inspection = REGISTERED,
  outcomes = COPIED,
}: WorldParams = {}): void => {
  store.setState({
    currentWorkspaceId: WORKSPACE,
    sessions: [session],
    projects: [project],
    currentSessionId: session.id,
    sessionMounts: { [session.id]: views },
    sessionProjectMounts: { [session.id]: toProjectMounts(views) },
  });
  storySpies.getProjectValue.mockImplementation(async () => carry);
  storySpies.tauriInvoke.mockImplementation(async (command?: unknown) => {
    if (command === 'worktree_inspect') {
      return inspection;
    }
    return command === 'worktree_carry_into' ? outcomes : null;
  });
};

beforeEach(async () => {
  await resetStoryStore();
  vi.clearAllMocks();
});

const carryCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'worktree_carry_into');

const say = async () => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({
    utterance: 'copy the env files into this branch',
    ports: kit.ports,
    steps: [{ commandId: 'mount.copySetupFiles', args: { mount: 'mount-retry' } }],
  });
  return store.getState().voicePlan?.steps[0];
};

type RunParams = {
  readonly target: ObjectTarget;
  readonly actionId: string;
  readonly choice?: string;
};

const run = async ({ target, actionId, choice }: RunParams) =>
  bindTarget({ state: store.getState(), target })?.run({
    actionId,
    env,
    choice: choice ?? null,
  });

const DIFF: ObjectTarget = {
  kind: 'diff',
  sessionId: session.id,
  worktreePath: TREE,
  status: null,
  remoteKind: null,
  patch: '',
  rebaseConflicts: 0,
};

const SESSION: ObjectTarget = { kind: 'session', sessionId: session.id };

describe('mount.copySetupFiles', () => {
  it('copies the ticked paths from the main checkout and tells what happened', async () => {
    seed();

    const step = await say();

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Copy setup files into retry-webhook');
    expect(step?.outcome).toMatchObject({ isOk: true, answer: { headline: LINE } });
    expect(carryCalls()).toEqual([
      [
        'worktree_carry_into',
        {
          repoPath: '/work/payments-api',
          worktreePath: TREE,
          paths: ['.env', '.env.local'],
        },
      ],
    ]);
  });

  it('is done, not failed, when every file is already there', async () => {
    seed({
      outcomes: [{ path: '.env', status: 'skipped-exists', isSecret: true, keptOut: [] }],
    });

    const step = await say();

    expect(step?.status).toBe('done');
    expect(step?.outcome).toMatchObject({
      isOk: true,
      answer: {
        headline: 'Nothing was copied into payments-api/retry-webhook. 1 file was already there.',
      },
    });
  });

  it('says no file is chosen yet and opens Worktree setup of that project', async () => {
    seed({ carry: null });

    const step = await say();

    expect(step?.reason).toBe(
      'No setup file is chosen yet for payments-api. Tick the ones to copy in Worktree setup.',
    );
    expect(store.getState().appStudio).toMatchObject({
      kind: 'workspace',
      section: `project:${project.id}`,
    });
    expect(carryCalls()).toEqual([]);
  });

  it.each([
    { name: 'a closed branch', views: [viewOf({ worktreePath: null })], inspection: REGISTERED },
    {
      name: 'a folder deleted from disk',
      views: [viewOf()],
      inspection: { kind: 'missing', path: TREE } as const,
    },
  ])('says that $name has no folder on disk', async ({ views, inspection }) => {
    seed({ views, inspection });

    const step = await say();

    expect(step?.reason).toBe('payments-api/retry-webhook has no folder on disk to copy into.');
    expect(carryCalls()).toEqual([]);
  });

  it('says there is nothing to copy when the branch is the main checkout', async () => {
    seed({ inspection: { ...REGISTERED, isMain: true } });

    const step = await say();

    expect(step?.reason).toBe(
      'payments-api/retry-webhook is the main checkout, so there is nothing to copy.',
    );
    expect(carryCalls()).toEqual([]);
  });
});

describe('Copy setup files in the menus', () => {
  it('runs from the branch page on the branch of that page', async () => {
    seed();

    expect(await run({ target: DIFF, actionId: 'diff.copySetupFiles' })).toBe('done');

    expect(showToast).toHaveBeenCalledExactlyOnceWith({ kind: 'success', message: LINE });
  });

  it('tells the reason when nothing is chosen, never an error', async () => {
    seed({ carry: '[]' });

    expect(await run({ target: DIFF, actionId: 'diff.copySetupFiles' })).toBe('unchanged');

    expect(showToast).toHaveBeenCalledExactlyOnceWith({
      kind: 'info',
      message:
        'No setup file is chosen yet for payments-api. Tick the ones to copy in Worktree setup.',
    });
  });

  it('asks which branch from the palette when the session has two', async () => {
    const relay = viewOf({
      id: 'mount-relay',
      branch: 'relay-timeout',
      worktreePath: '/work/trees/relay-timeout',
    });
    seed({ views: [viewOf(), relay] });
    const action = bindTarget({ state: store.getState(), target: SESSION })
      ?.resolve()
      .find((candidate) => candidate.id === 'session.copySetupFiles');

    expect(action?.placement).toBe('palette');
    expect(action?.choices?.map((choice) => choice.id)).toEqual(['mount-retry', 'mount-relay']);

    await run({ target: SESSION, actionId: 'session.copySetupFiles', choice: 'mount-relay' });

    expect(carryCalls()[0]?.[1]).toMatchObject({ worktreePath: '/work/trees/relay-timeout' });
  });
});
