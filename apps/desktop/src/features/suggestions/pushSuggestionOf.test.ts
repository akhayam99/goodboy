// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import type { SuggestionMount } from './deriveNextSteps';
import { pushSuggestionOf } from './pushSuggestionOf';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

const mountOf = (push: SuggestionMount['push']): SuggestionMount => ({
  mountId: brandId<MountId>({ value: 'mount-ledger' }),
  projectId: brandId<ProjectId>({ value: 'project-ledger' }),
  projectName: 'ledger-core',
  branch: 'ledger-rounding',
  worktreePath: '/work/ledger-core',
  push,
  aheadOfBase: null,
  isClean: true,
  pr: null,
  fetchedAt: null,
});

const fingerprintOf = (push: SuggestionMount['push']): string | undefined =>
  pushSuggestionOf({ mount: mountOf(push), sessionId: SESSION_ID })?.fingerprint;

describe('pushSuggestionOf fingerprint', () => {
  it('holds while the branch only gains commits', () => {
    expect(fingerprintOf({ kind: 'ahead', ahead: 1 })).toBe(
      fingerprintOf({ kind: 'ahead', ahead: 4 }),
    );
    expect(fingerprintOf({ kind: 'not-pushed', commits: 1 })).toBe(
      fingerprintOf({ kind: 'not-pushed', commits: 5 }),
    );
    expect(fingerprintOf({ kind: 'diverged', ahead: 1, behind: 1 })).toBe(
      fingerprintOf({ kind: 'diverged', ahead: 2, behind: 3 }),
    );
  });

  it('changes when the class of the fact changes', () => {
    expect(fingerprintOf({ kind: 'ahead', ahead: 1 })).not.toBe(
      fingerprintOf({ kind: 'diverged', ahead: 1, behind: 1 }),
    );
    expect(fingerprintOf({ kind: 'not-pushed', commits: 1 })).not.toBe(
      fingerprintOf({ kind: 'ahead', ahead: 1 }),
    );
  });
});
