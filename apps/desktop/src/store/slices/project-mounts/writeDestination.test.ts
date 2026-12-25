// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { MountId, ProjectId, SessionId, SessionProjectMount } from '@goodboy/types';
import { resolveWriteDestination } from './writeDestination';

const PROJECT_ID = 'project-web' as ProjectId;
const FOLDER_PROJECT_ID = 'project-notes' as ProjectId;
const MOUNT_ID = 'mount-web-main' as MountId;

const repoMount: SessionProjectMount = {
  mountId: MOUNT_ID,
  projectId: PROJECT_ID,
  mountName: 'web',
  worktreePath: '/sessions/one/web',
  repoRoot: '/repos/web',
  branch: 'ak/feat-thing',
  isAttached: true,
  sessionId: 'session-fixture' as SessionId,
  lastWorktreePath: null,
  baseBranch: null,
  parallelIndex: 0,
  diskState: 'present',
  revision: 0,
};

const folderMount: SessionProjectMount = {
  mountId: 'mount-notes' as MountId,
  projectId: FOLDER_PROJECT_ID,
  mountName: 'notes',
  worktreePath: '/sessions/one/notes',
  repoRoot: '/repos/notes',
  branch: '',
  isAttached: true,
  sessionId: 'session-fixture' as SessionId,
  lastWorktreePath: null,
  baseBranch: null,
  parallelIndex: 0,
  diskState: 'present',
  revision: 0,
};

describe('resolveWriteDestination', () => {
  it('names a git mount once when its name is the project name', () => {
    const destination = resolveWriteDestination({
      mount: repoMount,
      projectName: 'web',
      scratchPath: null,
    });
    expect(destination).toEqual({
      kind: 'mount',
      mountId: MOUNT_ID,
      projectId: PROJECT_ID,
      projectName: 'web',
      mountName: 'web',
      branch: 'ak/feat-thing',
      worktreePath: '/sessions/one/web',
      hasGit: true,
    });
  });

  it('marks a branchless folder mount as no git', () => {
    const destination = resolveWriteDestination({
      mount: folderMount,
      projectName: 'notes',
      scratchPath: null,
    });
    expect(destination.kind === 'mount' && destination.hasGit).toBe(false);
  });

  it('falls back to the session scratch folder when there is no mount', () => {
    const destination = resolveWriteDestination({
      mount: null,
      projectName: null,
      scratchPath: '/goodboy/scratch/session-1',
    });
    expect(destination).toEqual({ kind: 'scratch', path: '/goodboy/scratch/session-1' });
  });
});

describe('the first lap root destination', () => {
  const root = {
    projectId: PROJECT_ID,
    projectName: 'cascadia',
    path: '/games/cascadia',
    branch: 'main',
  };

  it('is chosen when the turn has no mount and a first lap project', () => {
    const destination = resolveWriteDestination({
      mount: null,
      projectName: null,
      scratchPath: null,
      root,
    });

    expect(destination).toEqual({ kind: 'root', ...root });
  });

  it('never replaces a mount and never reads as scratch', () => {
    const mounted = resolveWriteDestination({
      mount: repoMount,
      projectName: 'web',
      scratchPath: null,
      root,
    });
    const scratch = resolveWriteDestination({
      mount: null,
      projectName: null,
      scratchPath: '/scratch/one',
    });

    expect(mounted.kind).toBe('mount');
    expect(scratch.kind).toBe('scratch');
  });
});
