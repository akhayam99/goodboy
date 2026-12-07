// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type {
  MountId,
  Project,
  ProjectId,
  SessionId,
  SessionProjectMount,
  WorkspaceId,
} from '@goodboy/types';
import { mountDisplayName, resolveWriteDestination } from './writeDestination';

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

const WORKSPACE_ID = 'ws-1' as WorkspaceId;

const project = ({
  id,
  name,
  kind,
}: {
  readonly id: ProjectId;
  readonly name: string;
  readonly kind: 'repo' | 'folder';
}): Project =>
  ({
    id,
    workspaceId: WORKSPACE_ID,
    name,
    kind,
    rootPath: `/repos/${name}`,
  }) as Project;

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

describe('mountDisplayName', () => {
  it('drops the mount name when it repeats the project name', () => {
    expect(mountDisplayName({ projectName: 'notify-relay', mountName: 'notify-relay' })).toBe(
      'notify-relay',
    );
  });

  it('keeps a mount name that differs from the project', () => {
    expect(mountDisplayName({ projectName: 'notify-relay', mountName: 'hotfix' })).toBe(
      'notify-relay / hotfix',
    );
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

describe('the in place root destination of a plain folder', () => {
  const folderRoot = {
    projectId: FOLDER_PROJECT_ID,
    projectName: 'acme-notes',
    path: '/tmp/Documents/acme-notes',
    branch: null,
  };

  it('names the folder alone: no branch, no project folder suffix, no scratch', () => {
    const destination = resolveWriteDestination({
      mount: null,
      projectName: null,
      scratchPath: null,
      root: folderRoot,
    });

    expect(destination).toEqual({ kind: 'root', ...folderRoot });
  });

  it('gives way to a sessions/ folder mount a session already has', () => {
    const legacy = resolveWriteDestination({
      mount: folderMount,
      projectName: 'notes',
      scratchPath: null,
      root: folderRoot,
    });

    expect(legacy.kind).toBe('mount');
  });
});
