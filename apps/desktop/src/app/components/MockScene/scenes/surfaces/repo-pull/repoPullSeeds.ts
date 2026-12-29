import type { RepoPull } from '../../../../../../store/slices/repo-divergence/state';

export type RepoPullVariant =
  'badge' | 'one' | 'three' | 'many' | 'pulling' | 'refused' | 'done' | 'bar';

export type RepoSeed = {
  readonly name: string;
  readonly behind: number;
  readonly ahead?: number;
  readonly checkoutBranch?: string;
  readonly isStarred?: boolean;
  readonly pull?: RepoPull;
};

const THREE: ReadonlyArray<RepoSeed> = [
  { name: 'payments-api', behind: 3 },
  { name: 'notify-relay', behind: 12, isStarred: true },
  { name: 'ledger-core', behind: 1 },
];

const LONG_NAME = 'harborline-settlement-reconciliation-and-partner-payout-exports-service';

const MANY: ReadonlyArray<RepoSeed> = [
  ...THREE,
  { name: LONG_NAME, behind: 148 },
  ...Array.from({ length: 16 }, (_, index) => ({
    name: `northwind-service-${String(index + 1).padStart(2, '0')}`,
    behind: index + 1,
  })),
];

const FILES_IN_THE_WAY =
  'You changed files that the pull would replace: src/payouts/settle.ts, src/payouts/rounding.ts. Commit or discard them, then pull again.';

const GIT_WORDS =
  "fatal: impossibile bloccare il riferimento 'refs/heads/main': riferimento non trovato";

export const REPO_PULL_SEEDS: Readonly<Record<RepoPullVariant, ReadonlyArray<RepoSeed>>> = {
  badge: THREE,
  one: [
    { name: 'payments-api', behind: 3 },
    { name: 'notify-relay', behind: 0 },
    { name: 'ledger-core', behind: 0 },
  ],
  three: THREE,
  many: MANY,
  pulling: [
    { name: 'payments-api', behind: 3, pull: { kind: 'pulling', behind: 3 } },
    { name: 'notify-relay', behind: 0 },
    { name: 'ledger-core', behind: 1, pull: { kind: 'pulling', behind: 1 } },
  ],
  refused: [
    {
      name: 'payments-api',
      behind: 3,
      pull: {
        kind: 'refused',
        behind: 3,
        reason: FILES_IN_THE_WAY,
        gitWords: null,
        isPassing: false,
      },
    },
    {
      name: 'settlement-exports',
      behind: 5,
      pull: {
        kind: 'refused',
        behind: 5,
        reason: 'Git stopped this pull. Check the folder in the terminal, then pull again.',
        gitWords: GIT_WORDS,
        isPassing: false,
      },
    },
    { name: 'notify-relay', behind: 2, ahead: 1 },
    { name: 'ledger-core', behind: 1, checkoutBranch: 'mara/ledger-export' },
  ],
  done: THREE,
  bar: THREE,
};
