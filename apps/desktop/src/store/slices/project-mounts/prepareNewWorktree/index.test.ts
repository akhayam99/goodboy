// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId } from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';

const { carryIntoWorktree, worktreeSetupProposal } = vi.hoisted(() => ({
  carryIntoWorktree: vi.fn(),
  worktreeSetupProposal: vi.fn(),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../storyHarness')).dbModuleMock());

vi.mock('../../../../features/worktree/worktree', () => ({
  carryIntoWorktree,
  worktreeSetupProposal,
}));

import { storySpies, stubStoryInvoke } from '../../../storyHarness';
import { prepareNewWorktree, type RunSetupParams, type RunSetupResult } from '.';

const PROJECT = aProject({ name: 'payments-api', rootPath: '/repos/payments-api' });
const SESSION = aSession({ workspaceId: aWorkspace({}).id }).id;
const MOUNT = brandId<MountId>({ value: 'mount-payments' });
const CARRY_KEY = 'worktree.carry';
const SETUP_KEY = 'worktree.setup';
const OFFER_KEY = 'worktree.setup-offer.mount-payments';

const saved = new Map<string, string>();
const saveSetting = vi.fn(async (key: string, value: string) => {
  saved.set(key, value);
});
const reportError = vi.fn(async () => undefined);

type RunSetup = (params: RunSetupParams) => Promise<RunSetupResult>;

const prepare = (isReused = false, runSetup?: RunSetup) =>
  prepareNewWorktree({
    ...(runSetup === undefined ? {} : { runSetup }),
    saveSetting,
    reportError,
    sessionId: SESSION,
    mountId: MOUNT,
    project: PROJECT,
    created: {
      worktreePath: '/repos/payments-api/.goodboy/worktrees/retry-webhook',
      reused: isReused,
    },
  });

const REPO = '/repos/payments-api/.git';

type FolderParams = {
  readonly isOutside: boolean;
};

const folderIs = ({ isOutside }: FolderParams) =>
  stubStoryInvoke({
    repo_trust_inspect: {
      repoKey: REPO,
      state: 'none',
      files: [],
      digest: null,
      digestBeforeSkills: null,
      isOutside,
      isTextHeld: false,
      hasHeldSkills: false,
      hasHeldAgents: false,
    },
  });

type AnswersParams = {
  readonly answers: ReadonlyArray<boolean>;
};

const answered = ({ answers }: AnswersParams) =>
  storySpies.getSetting.mockImplementation(async (_db, key) =>
    key === 'repo_trust.entries'
      ? JSON.stringify(
          answers.map((isTrusted, at) => ({ repoKey: REPO, digest: `digest-${at}`, isTrusted })),
        )
      : null,
  );

const offerOf = (): unknown => JSON.parse(saved.get(OFFER_KEY) ?? 'null');

beforeEach(() => {
  vi.clearAllMocks();
  saved.clear();
  storySpies.getProjectValue.mockImplementation(async (params: unknown) =>
    typeof params === 'object' && params !== null
      ? (saved.get(String(Reflect.get(params, 'key'))) ?? null)
      : null,
  );
  carryIntoWorktree.mockResolvedValue([]);
  worktreeSetupProposal.mockResolvedValue(null);
  folderIs({ isOutside: false });
  answered({ answers: [true] });
});

describe('prepareNewWorktree', () => {
  it('carries exactly the ticked paths and offers the setup it found, never running it', async () => {
    saved.set(CARRY_KEY, JSON.stringify(['.env.local', 'config/local.json']));
    carryIntoWorktree.mockResolvedValue([
      { path: '.env.local', status: 'copied', isSecret: true, keptOut: [] },
      { path: 'config/local.json', status: 'skipped-exists', isSecret: false, keptOut: [] },
    ]);
    worktreeSetupProposal.mockResolvedValue({ command: 'pnpm install', source: 'pnpm-lock.yaml' });

    await prepare();

    expect(carryIntoWorktree).toHaveBeenCalledWith({
      repoPath: '/repos/payments-api',
      worktreePath: '/repos/payments-api/.goodboy/worktrees/retry-webhook',
      paths: ['.env.local', 'config/local.json'],
    });
    expect(offerOf()).toEqual({
      command: 'pnpm install',
      carried: 1,
      skipped: 1,
      state: 'offered',
    });
    expect(reportError).not.toHaveBeenCalled();
  });

  it('carries nothing when no path is ticked, so a secret never travels on its own', async () => {
    worktreeSetupProposal.mockResolvedValue({ command: 'pnpm install', source: 'pnpm-lock.yaml' });

    await prepare();

    expect(carryIntoWorktree).not.toHaveBeenCalled();
    expect(offerOf()).toEqual({
      command: 'pnpm install',
      carried: 0,
      skipped: 0,
      state: 'offered',
    });
  });

  it('uses the command the person saved over the proposal, and none when they cleared it', async () => {
    saved.set(SETUP_KEY, 'pnpm install --frozen-lockfile');
    worktreeSetupProposal.mockResolvedValue({ command: 'pnpm install', source: 'pnpm-lock.yaml' });

    await prepare();

    expect(offerOf()).toMatchObject({ command: 'pnpm install --frozen-lockfile' });
    expect(worktreeSetupProposal).not.toHaveBeenCalled();

    saved.clear();
    saved.set(SETUP_KEY, '   ');
    await prepare();

    expect(saved.has(OFFER_KEY)).toBe(false);
  });

  it('says nothing when there is nothing to carry and nothing to propose', async () => {
    await prepare();

    expect(saved.size).toBe(0);
    expect(saveSetting).not.toHaveBeenCalled();
  });

  it('leaves a reused worktree alone', async () => {
    saved.set(CARRY_KEY, JSON.stringify(['.env.local']));

    await prepare(true);

    expect(carryIntoWorktree).not.toHaveBeenCalled();
    expect(saveSetting).not.toHaveBeenCalled();
  });

  it('reports a failure instead of failing the mount', async () => {
    saved.set(CARRY_KEY, JSON.stringify(['.env.local']));
    carryIntoWorktree.mockRejectedValue(new Error('git failed: check-ignore'));

    await expect(prepare()).resolves.toBeNull();

    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't prepare the worktree", sessionId: SESSION }),
    );
    expect(saveSetting).not.toHaveBeenCalled();
  });

  it('runs the setup before it returns for an agent mount and marks the offer done', async () => {
    worktreeSetupProposal.mockResolvedValue({ command: 'pnpm install', source: 'pnpm-lock.yaml' });
    const runSetup = vi.fn(async () => ({ exitCode: 0, output: '' }));

    await expect(prepare(false, runSetup)).resolves.toBeNull();

    expect(runSetup).toHaveBeenCalledWith({
      command: 'pnpm install',
      cwd: '/repos/payments-api/.goodboy/worktrees/retry-webhook',
    });
    expect(offerOf()).toMatchObject({ command: 'pnpm install', state: 'done' });
  });

  it('returns one fact line and keeps the offer open when the setup fails', async () => {
    worktreeSetupProposal.mockResolvedValue({ command: 'pnpm install', source: 'pnpm-lock.yaml' });
    const runSetup = vi.fn(async () => ({
      exitCode: 1,
      output: 'ERR_PNPM_OUTDATED_LOCKFILE\nCannot install with frozen-lockfile\n',
    }));

    const fact = await prepare(false, runSetup);

    expect(fact).toContain('`pnpm install`');
    expect(fact).toContain('exit 1: Cannot install with frozen-lockfile');
    expect(fact?.includes('\n')).toBe(false);
    expect(offerOf()).toMatchObject({ state: 'offered' });
  });

  it('leaves a line behind while the setup runs, so a crash is not read as a ready folder', async () => {
    worktreeSetupProposal.mockResolvedValue({ command: 'pnpm install', source: 'pnpm-lock.yaml' });
    const seen: Array<unknown> = [];

    await prepare(false, async () => {
      seen.push(offerOf());
      return { exitCode: 0, output: '' };
    });

    expect(seen).toEqual([
      expect.objectContaining({
        command: 'pnpm install',
        state: 'offered',
        fact: expect.stringContaining('did not finish'),
      }),
    ]);
    expect(offerOf()).not.toHaveProperty('fact');
  });

  it('runs no setup when the repo declares none', async () => {
    const runSetup = vi.fn(async () => ({ exitCode: 0, output: '' }));

    await expect(prepare(false, runSetup)).resolves.toBeNull();

    expect(runSetup).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'was never allowed', answers: [] },
    { name: 'was refused after it was allowed', answers: [true, false] },
  ])('holds the setup of a project that $name and leaves the person one offer', async (given) => {
    answered({ answers: given.answers });
    saved.set(CARRY_KEY, JSON.stringify(['.env.local']));
    carryIntoWorktree.mockResolvedValue([
      { path: '.env.local', status: 'copied', isSecret: true, keptOut: [] },
    ]);
    worktreeSetupProposal.mockResolvedValue({ command: 'pnpm install', source: 'pnpm-lock.yaml' });
    const runSetup = vi.fn(async () => ({ exitCode: 0, output: '' }));

    const fact = await prepare(false, runSetup);

    expect(runSetup).not.toHaveBeenCalled();
    expect(fact).toContain('has not allowed');
    expect(fact).toContain('`pnpm install`');
    expect(offerOf()).toEqual({
      command: 'pnpm install',
      carried: 1,
      skipped: 0,
      state: 'offered',
      isHeld: true,
      fact,
    });
  });

  it('runs no setup and carries no file into code from outside, in an allowed project too', async () => {
    folderIs({ isOutside: true });
    saved.set(CARRY_KEY, JSON.stringify(['.env.local']));
    saved.set(SETUP_KEY, 'pnpm install');
    const runSetup = vi.fn(async () => ({ exitCode: 0, output: '' }));

    const fact = await prepare(false, runSetup);

    expect(runSetup).not.toHaveBeenCalled();
    expect(carryIntoWorktree).not.toHaveBeenCalled();
    expect(fact).toContain('outside the repository');
    expect(offerOf()).toEqual({
      command: 'pnpm install',
      carried: 0,
      skipped: 0,
      state: 'offered',
      fact,
    });
  });

  it('runs and carries nothing when it cannot tell whose code it is', async () => {
    stubStoryInvoke({ repo_trust_inspect: () => Promise.reject(new Error('git is busy')) });
    saved.set(CARRY_KEY, JSON.stringify(['.env.local']));
    saved.set(SETUP_KEY, 'pnpm install');
    const runSetup = vi.fn(async () => ({ exitCode: 0, output: '' }));

    await expect(prepare(false, runSetup)).resolves.toBeNull();

    expect(runSetup).not.toHaveBeenCalled();
    expect(carryIntoWorktree).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalled();
  });
});
