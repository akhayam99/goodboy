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
  workflowRuns: [],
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
  push: { kind: 'in-sync' },
  aheadOfBase: 3,
  isClean: true,
  pr: null,
  fetchedAt: null,
  ...overrides,
});

const kindsOf = ({
  mount,
  extra = {},
}: {
  readonly mount: SuggestionMount;
  readonly extra?: Partial<NextStepSignals>;
}) =>
  deriveNextSteps({ signals: { ...BASE, ...extra, mounts: [mount] } }).map(
    (suggestion) => suggestion.kind,
  );

describe('the pull request card waits for a pushed branch', () => {
  it('offers the pull request for a branch that is in sync with origin', () => {
    expect(kindsOf({ mount: mountOf({}) })).toEqual(['open-pr']);
  });

  it('offers the pull request once the branch is behind origin with nothing unpushed', () => {
    expect(kindsOf({ mount: mountOf({ push: { kind: 'behind', behind: 2 } }) })).toEqual([
      'open-pr',
    ]);
  });

  it('offers only the push for unpushed commits on a clean tree', () => {
    expect(kindsOf({ mount: mountOf({ push: { kind: 'ahead', ahead: 3 } }) })).toEqual([
      'push-branch',
    ]);
  });

  it('offers nothing for a dirty tree with unpushed commits', () => {
    expect(
      kindsOf({ mount: mountOf({ push: { kind: 'ahead', ahead: 3 }, isClean: false }) }),
    ).toEqual([]);
  });

  it('offers nothing while the push status is not loaded yet', () => {
    expect(kindsOf({ mount: mountOf({ push: null }) })).toEqual([]);
  });

  it('offers nothing for a branch with no remote copy and no commit count', () => {
    expect(kindsOf({ mount: mountOf({ push: { kind: 'not-pushed', commits: null } }) })).toEqual(
      [],
    );
  });

  it('offers only the history review for a diverged branch', () => {
    expect(
      kindsOf({ mount: mountOf({ push: { kind: 'diverged', ahead: 2, behind: 1 } }) }),
    ).toEqual(['push-branch']);
  });

  it('offers nothing while a check fix sits on the local branch', () => {
    expect(
      kindsOf({
        mount: mountOf({}),
        extra: {
          checkChains: [
            {
              mountId: MOUNT,
              chain: 'fixed-local',
              checkName: 'unit',
              commit: '9e4c1a7',
              commitCount: 1,
              outcome: null,
            },
          ],
        },
      }),
    ).toEqual([]);
  });

  it('offers nothing for a mount whose folder is gone', () => {
    expect(
      kindsOf({ mount: mountOf({}), extra: { goneMountIds: new Set<string>([MOUNT]) } }),
    ).toEqual([]);
  });

  it('carries the failure Scribe or the create left, so the card can show it and retry', () => {
    const suggestion = deriveNextSteps({
      signals: {
        ...BASE,
        mounts: [mountOf({ scribe: 'failed', scribeError: "Couldn't create the pull request" })],
      },
    }).find((candidate) => candidate.kind === 'open-pr');

    expect(suggestion?.detail).toBe('payments-api · Opening the pull request failed');
    expect(suggestion?.payload).toMatchObject({
      scribe: 'failed',
      scribeError: "Couldn't create the pull request",
    });
  });
});
