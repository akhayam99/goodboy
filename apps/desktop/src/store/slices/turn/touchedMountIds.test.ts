// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { MountId, ProjectId, SessionId, SessionProjectMount } from '@goodboy/types';
import { touchedMountIds } from './touchedMountIds';

const mount = (overrides: Partial<SessionProjectMount> = {}): SessionProjectMount => ({
  mountId: 'mount-web' as MountId,
  sessionId: 'session-touched' as SessionId,
  projectId: 'project-web' as ProjectId,
  mountName: 'acme-web',
  worktreePath: '/repo/acme-web',
  lastWorktreePath: null,
  repoRoot: '/repo/acme-web',
  branch: 'feat/checkout',
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 0,
  ...overrides,
});

const web = mount();
const nested = mount({
  mountId: 'mount-web-2' as MountId,
  mountName: 'acme-web 2',
  worktreePath: '/repo/acme-web/.goodboy/worktrees/second',
  parallelIndex: 1,
});
const api = mount({
  mountId: 'mount-api' as MountId,
  projectId: 'project-api' as ProjectId,
  mountName: 'acme-api',
  worktreePath: '/repo/acme-api',
  repoRoot: '/repo/acme-api',
  parallelIndex: 2,
});
const mounts = [web, nested, api];

describe('touchedMountIds', () => {
  it('maps relative and absolute edited paths to the worktree that holds them', () => {
    expect(
      touchedMountIds({
        mounts,
        workingDir: web.worktreePath,
        editedPaths: ['src/cart.ts', '/repo/acme-api/routes/promo.ts'],
      }),
    ).toEqual([web.mountId, api.mountId]);
  });

  it('picks the innermost worktree when one sits inside another', () => {
    expect(
      touchedMountIds({
        mounts,
        workingDir: web.worktreePath,
        editedPaths: ['./.goodboy/worktrees/second/src/a.ts'],
      }),
    ).toEqual([nested.mountId]);
  });

  it('resolves parent segments and ignores paths outside every worktree', () => {
    expect(
      touchedMountIds({
        mounts,
        workingDir: web.worktreePath,
        editedPaths: ['../acme-api/index.ts', '/tmp/scratch.txt', '../acme-api-old/x.ts'],
      }),
    ).toEqual([api.mountId]);
  });

  it('attributes nothing when the turn reported no edit', () => {
    expect(touchedMountIds({ mounts, workingDir: web.worktreePath, editedPaths: [] })).toEqual([]);
  });

  it('matches a Windows path by place and never a neighbour', () => {
    const touched = (editedPath: string) =>
      touchedMountIds({
        mounts: [mount({ worktreePath: 'C:\\repo\\acme-web' })],
        workingDir: 'C:\\repo\\acme-web',
        editedPaths: [editedPath],
      });
    expect(touched('c:/Repo/acme-web/src/cart.ts')).toEqual([web.mountId]);
    expect(touched('C:\\repo\\acme-web-old\\cart.ts')).toEqual([]);
  });

  it('reads Windows paths with backslashes', () => {
    expect(
      touchedMountIds({
        mounts: [mount({ worktreePath: 'C:\\repo\\acme-web' })],
        workingDir: 'C:\\repo\\acme-web',
        editedPaths: ['src\\cart.ts'],
      }),
    ).toEqual([web.mountId]);
  });
});
