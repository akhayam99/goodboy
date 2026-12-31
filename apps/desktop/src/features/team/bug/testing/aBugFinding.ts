import type { BugFinding } from '../bugLookTypes';

export const aBugFinding = (over: Partial<BugFinding> = {}): BugFinding => ({
  cause: 'The refund is rounded twice.',
  sure: 'sure',
  places: [
    {
      project: 'ledger-core',
      root: '/repo/ledger-core',
      path: 'src/refund.ts',
      line: 12,
      change: {
        kind: 'committed',
        sha: 'a1b2c3d4e5f6',
        author: 'Ada',
        changedAt: 1_765_800_000,
        subject: 'Round each line (#212)',
      },
    },
  ],
  proof: 'Refund 10.005 and read the export.',
  unknown: null,
  lookedAt: 'src/refund.ts',
  branches: [],
  ...over,
});
