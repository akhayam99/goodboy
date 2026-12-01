// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import { listResolveCandidates, type Database } from '@goodboy/db';
import { makeMigratedTestDatabase } from '@goodboy/db/test-helpers';
import { brandId, type MountId } from '@goodboy/types';
import { aProject, aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import { createResolveSlice } from './index';
import { resolveInitialState } from './state';
import { git, isAncestor, quarantineCandidate, splitCandidates } from './testing/gitWorktree';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../storyHarness';
import type { AppStore } from '../../store';

const h = vi.hoisted(() => ({
  execute: vi.fn(),
  select: vi.fn(),
  exec: vi.fn(),
  transaction: vi.fn(),
  startBatch: vi.fn(async (_params: unknown) => ({})),
}));

vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: h }));

vi.mock('../../../features/resolve/startBatch', () => ({ startBatch: h.startBatch }));

vi.mock('../../../features/resolve/draftRouting', () => ({
  draftRoutingOf: () => ({ provider: 'anthropic', model: 'claude-sonnet-5', effort: null }),
}));

vi.mock('../../../features/worktree/worktree', () => {
  const freeLease = ({ path }: { readonly path: string }) => ({
    path,
    holder: null,
    token: null,
    runId: null,
    isGranted: false,
    hasExited: false,
    waiting: [],
  });
  return {
    worktreeStatus: vi.fn(async ({ worktreePath }: { readonly worktreePath: string }) => ({
      branch: git(worktreePath, ['rev-parse', '--abbrev-ref', 'HEAD']),
      head: git(worktreePath, ['rev-parse', 'HEAD']),
    })),
    worktreeIsAncestor: vi.fn(
      async ({
        worktreePath,
        sha,
        head,
      }: {
        readonly worktreePath: string;
        readonly sha: string;
        readonly head: string;
      }) => isAncestor(worktreePath, sha, head),
    ),
    quarantineWorktreeCandidate: vi.fn(async (params: Parameters<typeof quarantineCandidate>[0]) =>
      quarantineCandidate(params),
    ),
    splitWorktreeCandidates: vi.fn(async (params: Parameters<typeof splitCandidates>[0]) =>
      splitCandidates(params),
    ),
    acquireWorktreeWriter: vi.fn(
      async ({ path, holder }: { readonly path: string; readonly holder: string }) => ({
        ...freeLease({ path }),
        holder,
        token: 'token',
        isGranted: true,
      }),
    ),
    releaseWorktreeWriter: vi.fn(async ({ path }: { readonly path: string }) =>
      freeLease({ path }),
    ),
  };
});

const MOUNT_ID = brandId<MountId>({ value: 'mount-1' });
const workspace = aWorkspace();
const project = aProject({ workspaceId: workspace.id });
const session = aSession({ workspaceId: workspace.id, activeProjectId: project.id });
const SESSION_ID = session.id;

let db: Database;
let repoRoot = '';
let worktreePath = '';

let appStore: StoryStore;

const mountTarget = () => ({ mountId: MOUNT_ID, mountRevision: 4, worktreePath });

const makeHarness = () => {
  const store = createStore<AppStore>((set, get) => ({
    ...appStore.getInitialState(),
    ...resolveInitialState,
    sessions: [session],
    workspaces: [workspace],
    projects: [project],
    sessionActiveProject: { [SESSION_ID]: project.id },
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          ...mountTarget(),
          sessionId: SESSION_ID,
          projectId: project.id,
          mountName: 'repo',
          lastWorktreePath: null,
          repoRoot,
          branch: 'feature/fix',
          baseBranch: 'main',
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 4,
        },
      ],
    },
    sessionGithub: {},
    diffComments: {},
    sessionPhaseRuns: {},
    ...createResolveSlice({ set, get }),
  }));
  return { store, actions: store.getState() };
};

beforeAll(async () => {
  appStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  h.exec.mockReset().mockImplementation(db.exec);
  h.execute.mockReset().mockImplementation(db.execute);
  h.select.mockReset().mockImplementation(db.select);
  h.transaction.mockReset().mockImplementation(db.transaction);
  h.startBatch.mockReset().mockImplementation(async (_params: unknown) => ({}));
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Workspace', 'workspace', 1, 1)",
    [workspace.id],
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, 'Goal', 'idle', 1, 1)",
    [SESSION_ID, workspace.id],
  );
  repoRoot = mkdtempSync(join(tmpdir(), 'goodboy-launch-mode-'));
  worktreePath = join(repoRoot, 'work');
  mkdirSync(worktreePath);
  git(worktreePath, ['init', '-b', 'feature/fix']);
  git(worktreePath, ['config', 'user.email', 'test@example.com']);
  git(worktreePath, ['config', 'user.name', 'Test']);
  git(worktreePath, ['config', 'commit.gpgsign', 'false']);
  writeFileSync(join(worktreePath, 'base.txt'), 'base\n');
  git(worktreePath, ['add', '--all']);
  git(worktreePath, ['commit', '--no-verify', '-m', 'base']);
});

afterEach(() => {
  rmSync(repoRoot, { recursive: true, force: true });
});

describe('the launch mode of a fix run', () => {
  const launchChoice = {
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    effort: null,
    commitStyle: null,
    hint: null,
  } as const;

  const record = async ({ mode }: { readonly mode: 'apply' | 'propose' | undefined }) => {
    const live = makeHarness();
    const choice = mode === undefined ? launchChoice : { ...launchChoice, mode };
    const batch = await live.actions.createResolveBatch({
      sessionId: SESSION_ID,
      threadIds: ['thread-a'],
      launchChoice: choice,
    });
    await live.actions.recordResolveAttempt({
      sessionId: SESSION_ID,
      agent: anAgent({
        sessionId: SESSION_ID,
        name: 'Fix comments, 1 comment',
        kind: 'resolver',
        status: 'running',
      }),
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      effort: null,
      instructions: null,
      phase: 'running',
      mountTarget: mountTarget(),
      candidateMode: 'apply',
      threadIds: ['thread-a'],
      batch: { batchId: batch.id, launchChoice: choice },
    });
    return listResolveCandidates({ db, sessionId: SESSION_ID });
  };

  it('captures a candidate and edits nothing when the batch says propose', async () => {
    expect(await record({ mode: 'propose' })).toHaveLength(1);
  });

  it('captures nothing for a batch that says apply', async () => {
    expect(await record({ mode: 'apply' })).toHaveLength(0);
  });

  it('captures nothing for a launch that carries no mode at all', async () => {
    expect(await record({ mode: undefined })).toHaveLength(0);
  });
});
