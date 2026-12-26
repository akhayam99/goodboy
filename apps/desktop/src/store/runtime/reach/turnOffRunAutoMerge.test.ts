import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import { brandId, type MountId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';
import { turnOffRunAutoMerge } from './turnOffRunAutoMerge';

vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);

const WORKSPACE = aWorkspace();
const PROJECT = aProject({ workspaceId: WORKSPACE.id, name: 'payments-api' });
const SESSION = aSession({ workspaceId: WORKSPACE.id });
const MOUNT = brandId<MountId>({ value: 'mount-payments-api' });

type GhParams = {
  readonly args: ReadonlyArray<string>;
};

type HostParams = {
  readonly isAutoMerge: boolean;
  readonly isMerged?: boolean;
  readonly refusal?: string;
};

const stubHost = ({ isAutoMerge, isMerged = false, refusal }: HostParams): Array<string> => {
  const calls: string[] = [];
  stubStoryInvoke({
    gh_run: ({ args }: GhParams) => {
      const line = args.join(' ');
      calls.push(line);
      if (line.includes('--disable-auto') && refusal !== undefined) {
        return Promise.resolve({ stdout: '', stderr: refusal, exitCode: 1 });
      }
      const view = {
        state: isMerged ? 'MERGED' : 'OPEN',
        autoMergeRequest: isAutoMerge ? { mergeMethod: 'SQUASH' } : null,
      };
      return Promise.resolve({ stdout: JSON.stringify(view), stderr: '', exitCode: 0 });
    },
  });
  return calls;
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [WORKSPACE],
    projects: [PROJECT],
    sessions: [SESSION],
    sessionProjectMounts: {
      [SESSION.id]: [
        {
          mountId: MOUNT,
          sessionId: SESSION.id,
          projectId: PROJECT.id,
          mountName: 'payments-api',
          worktreePath: '/worktrees/payments-api',
          lastWorktreePath: '/worktrees/payments-api',
          repoRoot: '/repos/payments-api',
          branch: 'hl/fix-credit',
          baseBranch: 'main',
          parallelIndex: 0,
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
  });
});

const turnOff = () =>
  turnOffRunAutoMerge({ getState: store.getState })({
    sessionId: SESSION.id,
    mountId: MOUNT,
    number: 318,
  });

describe('turning off the auto-merge a run turned on', () => {
  it('cancels it on the host', async () => {
    const calls = stubHost({ isAutoMerge: true });

    expect(await turnOff()).toBe('cancelled');
    expect(calls).toContain('pr merge 318 --disable-auto');
  });

  it.each([
    ['it is off already', { isAutoMerge: false }],
    ['the pull request merged', { isAutoMerge: true, isMerged: true }],
  ])('writes nothing when %s', async (_reason, host) => {
    const calls = stubHost(host);

    expect(await turnOff()).toBe('was_off');
    expect(calls.some((line) => line.includes('--disable-auto'))).toBe(false);
  });

  it('fails with the reason of the host', async () => {
    stubHost({ isAutoMerge: true, refusal: 'HTTP 502 from api.github.com' });

    await expect(turnOff()).rejects.toThrow('HTTP 502');
  });
});
