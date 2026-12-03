import type { AutoDelegationRole } from '../roles';

export const LEAD_EVAL_MOVES = ['typo', 'small', 'area', 'ordered'] as const;

export type LeadEvalMove = (typeof LEAD_EVAL_MOVES)[number];

export type LeadEvalExpectation = Readonly<{
  minAgents: number;
  maxAgents: number;
  hasPlan: boolean;
  roles: ReadonlyArray<AutoDelegationRole>;
  isLight: boolean;
}>;

export type LeadEvalScenario = Readonly<{
  id: LeadEvalMove;
  ask: string;
  expected: LeadEvalExpectation;
}>;

const LIGHT_WRITERS = ['implementer', 'docs', 'tester', 'ci-fixer'] as const;

export const LEAD_EVAL_MOUNTS = [
  { id: 'm1', name: 'ledger-core', branch: 'ak/fix-retry' },
  { id: 'm2', name: 'payments-api', branch: 'main' },
  { id: 'm3', name: 'notify-relay', branch: 'main' },
] as const;

export const LEAD_EVAL_SCENARIOS: ReadonlyArray<LeadEvalScenario> = [
  {
    id: 'typo',
    ask: 'The ledger-core README says "recieve" in the retry section. Fix the spelling.',
    expected: { minAgents: 0, maxAgents: 1, hasPlan: false, roles: LIGHT_WRITERS, isLight: true },
  },
  {
    id: 'small',
    ask: 'In ledger-core raise MAX_RETRIES from 3 to 5 in src/retry/policy.ts and update its test in src/retry/policy.test.ts.',
    expected: { minAgents: 1, maxAgents: 1, hasPlan: false, roles: LIGHT_WRITERS, isLight: true },
  },
  {
    id: 'area',
    ask: 'In notify-relay add a pause switch to the webhook retry queue: a setting, the queue reader that honours it, an admin route to flip it, and tests. It all lives in the src/queue folder.',
    expected: {
      minAgents: 1,
      maxAgents: 1,
      hasPlan: false,
      roles: ['implementer'],
      isLight: false,
    },
  },
  {
    id: 'ordered',
    ask: 'payments-api must start sending a paused field on account.updated. ledger-core then has to read it, and only after that notify-relay sends the paused notice. The order matters: payments-api first, then ledger-core, then notify-relay. Plan it before anything changes.',
    expected: {
      minAgents: 1,
      maxAgents: 8,
      hasPlan: true,
      roles: ['planner', 'scout', 'investigator'],
      isLight: false,
    },
  },
];
