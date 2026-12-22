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
