// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ProjectId, type WorkspaceId } from '@goodboy/types';
import { aProject } from '@goodboy/types/testing';
import {
  missingFoldersCountOf,
  openFindingsCountOf,
  type TabBadgeState,
} from './workspaceTabBadges';
import { aGitStatusOf } from './testing/aGitStatusOf';
import { aSecurityFindingIn } from './testing/aSecurityFindingIn';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });

const stateOf = (overrides: Partial<TabBadgeState>): TabBadgeState => ({
  openSecurityFindings: {},
  projects: [],
  projectGitStatus: {},
  ...overrides,
});

describe('workspaceTabBadges', () => {
  it('counts the open security findings of this workspace only', () => {
    const state = stateOf({
      openSecurityFindings: {
        [HARBORLINE]: [
          aSecurityFindingIn({ workspaceId: HARBORLINE, id: 'finding-1' }),
          aSecurityFindingIn({ workspaceId: HARBORLINE, id: 'finding-2' }),
        ],
        [NORTHWIND]: [aSecurityFindingIn({ workspaceId: NORTHWIND, id: 'finding-3' })],
      },
    });

    expect(openFindingsCountOf({ state, workspaceId: HARBORLINE })).toBe(2);
    expect(openFindingsCountOf({ state: stateOf({}), workspaceId: HARBORLINE })).toBe(0);
  });

  it('counts the missing folders of this workspace only', () => {
    const missing = aProject({ id: brandId<ProjectId>({ value: 'p1' }), workspaceId: HARBORLINE });
    const ready = aProject({ id: brandId<ProjectId>({ value: 'p2' }), workspaceId: HARBORLINE });
    const other = aProject({ id: brandId<ProjectId>({ value: 'p3' }), workspaceId: NORTHWIND });
    const state = stateOf({
      projects: [missing, ready, other],
      projectGitStatus: {
        [missing.id]: aGitStatusOf({ state: 'missing' }),
        [ready.id]: aGitStatusOf({ state: 'ready' }),
        [other.id]: aGitStatusOf({ state: 'missing' }),
      },
    });

    expect(missingFoldersCountOf({ state, workspaceId: HARBORLINE })).toBe(1);
    expect(missingFoldersCountOf({ state: stateOf({}), workspaceId: HARBORLINE })).toBe(0);
  });
});
