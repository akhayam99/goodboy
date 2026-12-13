// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import { deriveNextSteps, type SuggestionMount } from './deriveNextSteps';
import type { NextStepSignals } from './nextStepSignals';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-payments-api' });
const PROJECT = brandId<ProjectId>({ value: 'project-payments-api' });

const BASE: NextStepSignals = {
  sessionId: SESSION,
  plans: [],
  consumedPlanIds: new Set(),
  openQuestionCount: 0,
  hasPullRequest: false,
  eligibleThreadCount: 0,
  mountEvents: [],
  projects: [],
};

const mountOf = (overrides: Partial<SuggestionMount>): SuggestionMount => ({
  mountId: MOUNT,
  projectId: PROJECT,
  projectName: 'payments-api',
  branch: 'hl/refund-retry',
  worktreePath: '/w/payments-api',
  push: { kind: 'ahead', ahead: 2 },
  aheadOfBase: 2,
  isClean: true,
  pr: null,
  fetchedAt: null,
  ...overrides,
});

const kindsOf = ({ signals }: { readonly signals: Partial<NextStepSignals> }) =>
  deriveNextSteps({ signals: { ...BASE, mounts: [mountOf({})], ...signals } }).map(
    (move) => move.kind,
  );

describe('moves that depend on branch facts wait for the read', () => {
  it('offers the push once the mount was read', () => {
    expect(kindsOf({ signals: {} })).toEqual(['push-branch']);
  });

  it('offers no push and no pull request while the mount is unread', () => {
    expect(kindsOf({ signals: { unreadMountIds: new Set([MOUNT]) } })).toEqual([]);
    expect(
      kindsOf({
        signals: {
          mounts: [mountOf({ push: { kind: 'in-sync' } })],
          unreadMountIds: new Set([MOUNT]),
        },
      }),
    ).toEqual([]);
  });

  it('offers neither move for a mount whose read failed', () => {
    expect(kindsOf({ signals: { failedMountIds: new Set([MOUNT]) } })).toEqual([]);
  });

  it('offers neither move once the read shows the branch merged', () => {
    expect(kindsOf({ signals: { mounts: [], settledMountIds: [MOUNT] } })).toEqual([]);
  });

  it('keeps moves that need no branch facts while the mount is unread', () => {
    expect(
      kindsOf({ signals: { openQuestionCount: 1, unreadMountIds: new Set([MOUNT]) } }),
    ).toEqual(['answer-questions']);
  });
});
