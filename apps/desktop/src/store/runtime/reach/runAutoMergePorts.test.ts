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
import { runAutoMergePorts } from './runAutoMergePorts';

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
        headRefOid: 'abc1234',
        autoMergeRequest: isAutoMerge ? { enabledAt: '2026-10-07T08:00:00Z' } : null,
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

const target = {
  sessionId: SESSION.id,
  mountId: MOUNT,
  number: 318,
  projectId: PROJECT.id,
  url: 'https://github.com/harborline/payments-api/pull/318',
};

const ports = () => runAutoMergePorts({ getState: store.getState });

describe('the auto-merge of a pull request on its host', () => {
  it('reads whether it is on, since when, and the commit online', async () => {
    stubHost({ isAutoMerge: true });

    expect(await ports().readAutoMerge(target)).toEqual({
      isOpen: true,
      isOn: true,
      headSha: 'abc1234',
      enabledAt: '2026-10-07T08:00:00Z',
    });
  });

  it('reads a merged pull request as ended, never as on', async () => {
    stubHost({ isAutoMerge: true, isMerged: true });

    expect(await ports().readAutoMerge(target)).toMatchObject({ isOpen: false, isOn: false });
  });

  it('still reaches the pull request of an archived session, through its project', async () => {
    const calls = stubHost({ isAutoMerge: true });
    store.setState({ sessions: [], sessionProjectMounts: {} });

    expect((await ports().readAutoMerge(target)).isOn).toBe(true);
    await ports().cancelAutoMerge(target);
    expect(calls.at(-1)).toBe('pr merge 318 --disable-auto');
  });

  it('cancels it on the host, and fails with the reason of the host', async () => {
    const calls = stubHost({ isAutoMerge: true });
    await ports().cancelAutoMerge(target);
    expect(calls).toEqual(['pr merge 318 --disable-auto']);

    stubHost({ isAutoMerge: true, refusal: 'HTTP 502 from api.github.com' });
    await expect(ports().cancelAutoMerge(target)).rejects.toThrow('HTTP 502');
  });
});
