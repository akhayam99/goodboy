import type { ResultPullRequest } from '@goodboy/core/auto';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { aDelegation, aView } from './autoViewFixtures';

const PULL_REQUEST: ResultPullRequest = {
  state: 'opened',
  mountId: 'mount-ledger-core',
  grantId: null,
  textVersion: 'attempt-scribe:4f1c2a9b7d3e6f80',
  title: 'Export the ledger as CSV',
  body: 'Adds a CSV export to ledger-core.',
  number: 57,
  url: 'https://github.com/harborline/ledger-core/pull/57',
  message: null,
  startedAt: null,
  merge: { state: 'asked', method: 'squash', sha: 'abc1234def5678' },
};

const scribe = aDelegation({
  key: 'scribe',
  role: 'scribe',
  state: 'settled',
  outcome: 'completed',
  settledAt: 1_200,
  result: {
    declared: { summary: 'Pull request #57 is open.' },
    verified: { changedFiles: [], checks: [], pullRequest: PULL_REQUEST },
    cost: { usd: 0.08, basis: 'reported' },
  },
});

export const workLeadMergeView = (): AutoTreeView =>
  aView({ phase: 'done', delegations: [scribe] });
