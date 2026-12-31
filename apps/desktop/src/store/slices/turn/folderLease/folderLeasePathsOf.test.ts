// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aProject } from '@goodboy/types/testing';
import { folderLeasePathsOf } from './folderLeasePathsOf';

const PLACES = [
  { name: 'harborline', rootPath: '/tmp/Projects/harborline', kind: 'folder' },
  { name: 'Projects', rootPath: '/tmp/Projects', kind: 'folder' },
  { name: 'docs', rootPath: '/tmp/Projects/harborline/docs', kind: 'folder' },
  { name: 'ledger-core', rootPath: '/tmp/Projects/harborline/ledger-core', kind: 'repo' },
  { name: 'harborline-old', rootPath: '/tmp/Projects/harborline-old', kind: 'folder' },
] as const;

const state = { projects: PLACES.map((place) => aProject(place)) };

describe('folderLeasePathsOf', () => {
  it('takes the folder projects around and inside it, never a repository or a neighbour', () => {
    expect(folderLeasePathsOf({ state, path: '/tmp/Projects/harborline' })).toEqual([
      '/tmp/Projects/harborline',
      '/tmp/Projects',
      '/tmp/Projects/harborline/docs',
    ]);
  });

  it('is the path alone when nothing is nested', () => {
    expect(folderLeasePathsOf({ state: { projects: [] }, path: '/tmp/notify-relay' })).toEqual([
      '/tmp/notify-relay',
    ]);
  });
});
