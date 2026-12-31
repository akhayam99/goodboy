import { describe, expect, it } from 'vitest';
import type { FolderGitProbe } from '@goodboy/types';
import { folderGitActionsOf } from './folderGitActionsOf';

type ProbeParams = {
  readonly hasRemoteBranch: boolean;
};

const probeOf = ({ hasRemoteBranch }: ProbeParams): FolderGitProbe => ({
  path: '/work/harborline',
  state: 'tracked',
  rootPath: '/work/harborline',
  branch: 'main',
  commitCount: 3,
  remoteUrl: null,
  hasRemoteBranch,
});

const OFFLINE = probeOf({ hasRemoteBranch: false });
const ONLINE = probeOf({ hasRemoteBranch: true });

describe('folderGitActionsOf', () => {
  it('offers git and Publish until the first commit', () => {
    expect(folderGitActionsOf({ row: 'no-git', probe: OFFLINE })).toEqual(['track', 'publish']);
    expect(folderGitActionsOf({ row: 'no-commits', probe: OFFLINE })).toEqual(['track', 'publish']);
  });

  it('offers Publish only while nothing is online', () => {
    expect(folderGitActionsOf({ row: 'in-place', probe: OFFLINE })).toEqual([
      'publish',
      'branches',
    ]);
    expect(folderGitActionsOf({ row: 'in-place', probe: ONLINE })).toEqual(['branches']);
  });

  it('offers the way back to the folder for a repository that is not online', () => {
    expect(folderGitActionsOf({ row: 'local', probe: OFFLINE })).toEqual(['publish', 'keep']);
  });

  it('offers nothing where nothing is known', () => {
    expect(folderGitActionsOf({ row: 'hidden', probe: null })).toEqual([]);
  });
});
