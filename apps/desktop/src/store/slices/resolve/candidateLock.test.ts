import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { stubStoryInvoke } from '../../storyHarness';
import { withCandidateLock } from './candidateLock';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);

const HELD = {
  path: '/repo/payments-api',
  holder: 'person-commit',
  token: null,
  runId: null,
  isGranted: false,
  hasExited: false,
  waiting: [],
};

beforeEach(() => {
  vi.mocked(invoke).mockClear();
  stubStoryInvoke({ worktree_writer_acquire: HELD });
});

describe('applying a fix while a commit runs in the folder', () => {
  it('asks once and never stands in line, so the folder is free when the commit ends', async () => {
    const run = vi.fn();

    await expect(
      withCandidateLock({ worktreePath: '/repo/payments-api', holder: 'accept:candidate-1', run }),
    ).rejects.toThrow('Another writer holds this worktree');

    expect(run).not.toHaveBeenCalled();
    expect(vi.mocked(invoke).mock.calls).toEqual([
      [
        'worktree_writer_acquire',
        { path: '/repo/payments-api', holder: 'accept:candidate-1', token: null },
      ],
    ]);
  });
});
