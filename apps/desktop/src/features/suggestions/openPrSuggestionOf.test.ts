// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { openPrSuggestionOf } from './openPrSuggestionOf';
import type { OpenPrTarget } from './types';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });

const targetOf = (overrides: Partial<OpenPrTarget>): OpenPrTarget => ({
  mountId: brandId<MountId>({ value: 'mount-ledger' }),
  projectId: brandId<ProjectId>({ value: 'project-ledger' }),
  projectName: 'ledger-core',
  branch: 'ledger-rounding',
  worktreePath: '/work/ledger-core',
  ahead: 3,
  scribe: null,
  scribeError: null,
  ...overrides,
});

const SECOND_MOUNT = brandId<MountId>({ value: 'mount-fees' });

describe('openPrSuggestionOf', () => {
  it('stays away for a dismissed branch after one more commit', () => {
    const first = openPrSuggestionOf({ sessionId: SESSION_ID, targets: [targetOf({})] });
    const dismissedFingerprints = new Set([first?.fingerprint ?? '']);

    const later = openPrSuggestionOf({
      sessionId: SESSION_ID,
      targets: [targetOf({ ahead: 4 })],
      dismissedFingerprints,
    });

    expect(first).not.toBeNull();
    expect(later).toBeNull();
  });

  it('offers another branch after one is dismissed', () => {
    const dismissedFingerprints = new Set([
      openPrSuggestionOf({ sessionId: SESSION_ID, targets: [targetOf({})] })?.fingerprint ?? '',
    ]);

    const next = openPrSuggestionOf({
      sessionId: SESSION_ID,
      targets: [targetOf({}), targetOf({ mountId: SECOND_MOUNT, branch: 'ledger-fees' })],
      dismissedFingerprints,
    });

    expect(next?.payload.branch).toBe('ledger-fees');
  });
});
