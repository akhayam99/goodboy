import { describe, expect, it } from 'vitest';
import type { FolderGitProbe } from '@goodboy/types';
import { startingPlaceOf } from './startingPlaceOf';

const probeOf = (changes: Partial<FolderGitProbe>): FolderGitProbe => ({
  path: '/work/harborline',
  state: 'tracked',
  rootPath: '/work/harborline',
  branch: 'main',
  commitCount: 3,
  remoteUrl: null,
  hasRemoteBranch: false,
  ...changes,
});

describe('startingPlaceOf', () => {
  it('five kinds', () => {
    const inFolder = { kind: 'folder', gitChoice: 'in-place' };

    expect(startingPlaceOf({ probe: probeOf({ state: 'none' }) })).toEqual({
      kind: 'folder',
      gitChoice: null,
    });
    expect(startingPlaceOf({ probe: probeOf({ state: 'above' }) })).toEqual({
      kind: 'folder',
      gitChoice: null,
    });
    expect(startingPlaceOf({ probe: probeOf({ state: 'empty', commitCount: 0 }) })).toEqual(
      inFolder,
    );
    expect(startingPlaceOf({ probe: probeOf({}) })).toEqual(inFolder);
    expect(startingPlaceOf({ probe: probeOf({ hasRemoteBranch: true }) })).toEqual({
      kind: 'repo',
      gitChoice: null,
    });
  });

  it('a clone on a new local branch is online', () => {
    const probe = probeOf({
      branch: 'ak/boats',
      remoteUrl: 'https://example.com/acme/harborline.git',
      hasRemoteBranch: true,
    });

    expect(startingPlaceOf({ probe }).kind).toBe('repo');
  });

  it('an address alone is not online', () => {
    const probe = probeOf({ remoteUrl: 'https://example.com/acme/harborline.git' });

    expect(startingPlaceOf({ probe }).kind).toBe('folder');
  });
});
