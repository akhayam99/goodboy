// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ProjectId, WorkspaceGitStatus, WorkspaceId } from '@goodboy/types';
import {
  missingFoldersCountOf,
  openFindingsCountOf,
  type TabBadgeState,
} from './workspaceTabBadges';

const HARBORLINE = 'ws-1' as WorkspaceId;
const NORTHWIND = 'ws-2' as WorkspaceId;

const gitStatus = (state: WorkspaceGitStatus['state']): WorkspaceGitStatus => ({
  state,
  branch: null,
  headSubject: null,
  upstreamDistance: { kind: 'unknown', reason: 'rev-list-failed' },
  workingTree: { kind: 'unknown', reason: 'status-read-failed' },
  upstream: null,
  inProgress: null,
});

const stateOf = (overrides: Partial<TabBadgeState>): TabBadgeState => ({
  openSecurityFindings: {},
  projects: [],
  projectGitStatus: {},
  ...overrides,
});

describe('workspaceTabBadges', () => {
  it('counts the open security findings of this workspace only', () => {
    const state = stateOf({
      openSecurityFindings: { [HARBORLINE]: [{}, {}], [NORTHWIND]: [{}] } as never,
    });

    expect(openFindingsCountOf({ state, workspaceId: HARBORLINE })).toBe(2);
    expect(openFindingsCountOf({ state: stateOf({}), workspaceId: HARBORLINE })).toBe(0);
  });

  it('counts the missing folders of this workspace only', () => {
    const p1 = 'p1' as ProjectId;
    const p2 = 'p2' as ProjectId;
    const p3 = 'p3' as ProjectId;
    const state = stateOf({
      projects: [
        { id: p1, workspaceId: HARBORLINE },
        { id: p2, workspaceId: HARBORLINE },
        { id: p3, workspaceId: NORTHWIND },
      ] as never,
      projectGitStatus: {
        [p1]: gitStatus('missing'),
        [p2]: gitStatus('ready'),
        [p3]: gitStatus('missing'),
      },
    });

    expect(missingFoldersCountOf({ state, workspaceId: HARBORLINE })).toBe(1);
    expect(missingFoldersCountOf({ state: stateOf({}), workspaceId: HARBORLINE })).toBe(0);
  });
});
