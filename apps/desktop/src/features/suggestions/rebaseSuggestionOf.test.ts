// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import type { SuggestionProject } from './deriveNextSteps';
import { rebaseSuggestionOf } from './rebaseSuggestionOf';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

const projectOf = (behind: number): SuggestionProject => ({
  id: 'ledger-core',
  mountId: brandId<MountId>({ value: 'mount-ledger' }),
  projectId: brandId<ProjectId>({ value: 'project-ledger' }),
  projectName: 'ledger-core',
  branch: 'ledger-rounding',
  worktreePath: '/work/ledger-core',
  baseBranch: 'main',
  mainDistance: behind,
});

const fingerprintOf = (behind: number): string | undefined =>
  rebaseSuggestionOf({
    sessionId: SESSION_ID,
    projects: [projectOf(behind)],
    goneMountIds: new Set<string>(),
  })?.fingerprint;

describe('rebaseSuggestionOf fingerprint', () => {
  it('holds while the branch falls further behind', () => {
    expect(fingerprintOf(2)).toBeDefined();
    expect(fingerprintOf(2)).toBe(fingerprintOf(9));
  });
});

const suggestionOf = (project: SuggestionProject) =>
  rebaseSuggestionOf({
    sessionId: SESSION_ID,
    projects: [project],
    goneMountIds: new Set<string>(),
  });

describe('rebaseSuggestionOf for a branch with no commit of its own', () => {
  it('stays silent when the branch has no commit and the tree is clean', () => {
    expect(suggestionOf({ ...projectOf(2), aheadOfBase: 0, isClean: true })).toBeNull();
  });

  it('still suggests when the count of its own commits is unknown', () => {
    expect(suggestionOf({ ...projectOf(2), aheadOfBase: null, isClean: true })).not.toBeNull();
  });

  it('still suggests when the tree is dirty or unknown', () => {
    expect(suggestionOf({ ...projectOf(2), aheadOfBase: 0, isClean: false })).not.toBeNull();
    expect(suggestionOf({ ...projectOf(2), aheadOfBase: 0, isClean: null })).not.toBeNull();
  });

  it('still suggests when the branch has a commit of its own', () => {
    expect(suggestionOf({ ...projectOf(2), aheadOfBase: 1, isClean: true })).not.toBeNull();
  });

  it('still shows a stopped rebase', () => {
    const stopped = suggestionOf({
      ...projectOf(0),
      aheadOfBase: 0,
      isClean: true,
      rebaseStop: { conflicts: 1 },
    });
    expect(stopped?.title).toContain('Finish the rebase');
  });
});
