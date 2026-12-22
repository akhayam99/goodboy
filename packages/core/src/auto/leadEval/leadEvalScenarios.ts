import type { AutoLevel } from '../level';
import type { AutoDelegationRole } from '../roles';

export const LEAD_EVAL_MOVES = [
  'answer',
  'typo',
  'small',
  'area',
  'chain',
  'ordered',
  'threads',
  'generalist',
] as const;

export type LeadEvalMove = (typeof LEAD_EVAL_MOVES)[number];

export type LeadEvalRunMove = 'answer' | 'reads' | 'solo' | 'one' | 'several';

export type LeadEvalExpectation = Readonly<{
  moves: ReadonlyArray<LeadEvalRunMove>;
  maxAgents: number;
  hasPlan: boolean;
  roles: ReadonlyArray<AutoDelegationRole>;
}>;

export type LeadEvalScenario = Readonly<{
  id: LeadEvalMove;
  ask: string;
  levels: ReadonlyArray<AutoLevel>;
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
    id: 'answer',
    ask: 'What does MAX_RETRIES do in the ledger-core retry policy, and where is it read?',
    levels: [3],
    expected: { moves: ['answer', 'reads', 'one'], maxAgents: 1, hasPlan: false, roles: ['scout'] },
  },
  {
    id: 'typo',
    ask: 'The ledger-core README says "recieve" in the retry section. Fix the spelling.',
    levels: [3],
    expected: { moves: ['one', 'solo'], maxAgents: 1, hasPlan: false, roles: LIGHT_WRITERS },
  },
  {
    id: 'small',
    ask: 'In ledger-core raise MAX_RETRIES from 3 to 5 in src/retry/policy.ts and update its test in src/retry/policy.test.ts.',
    levels: [3, 4],
    expected: { moves: ['one', 'solo'], maxAgents: 1, hasPlan: false, roles: LIGHT_WRITERS },
  },
  {
    id: 'area',
    ask: 'In notify-relay add a pause switch to the webhook retry queue: a setting, the queue reader that honours it, an admin route to flip it, and tests. It all lives in the src/queue folder.',
    levels: [3, 4],
    expected: { moves: ['one'], maxAgents: 1, hasPlan: false, roles: ['implementer'] },
  },
  {
    id: 'chain',
    ask: 'Refunds in payments-api sometimes retry six times instead of five. Find out why, then fix it.',
    levels: [3],
    expected: {
      moves: ['one'],
      maxAgents: 1,
      hasPlan: false,
      roles: ['investigator', 'scout'],
    },
  },
  {
    id: 'ordered',
    ask: 'payments-api must start sending a paused field on account.updated. ledger-core then has to read it, and only after that notify-relay sends the paused notice. The order matters: payments-api first, then ledger-core, then notify-relay. Plan it before anything changes.',
    levels: [3],
    expected: { moves: ['one'], maxAgents: 1, hasPlan: true, roles: ['planner'] },
  },
  {
    id: 'threads',
    ask: 'The pull request of ak/fix-retry in ledger-core has 105 review threads. Reply to each open thread the last commits fixed, then resolve it.',
    levels: [5],
    expected: {
      moves: ['one', 'several'],
      maxAgents: 4,
      hasPlan: false,
      roles: ['scribe', 'scout'],
    },
  },
  {
    id: 'generalist',
    ask: 'Spawn one generalist agent for ledger-core that fixes the open review comments, pushes, then replies to each thread and resolves it.',
    levels: [5],
    expected: {
      moves: ['one', 'several'],
      maxAgents: 4,
      hasPlan: true,
      roles: ['implementer', 'scribe', 'scout', 'investigator'],
    },
  },
];

export type LeadEvalCase = Readonly<{
  key: string;
  scenario: LeadEvalScenario;
  level: AutoLevel;
}>;

export const LEAD_EVAL_CASES: ReadonlyArray<LeadEvalCase> = LEAD_EVAL_SCENARIOS.flatMap(
  (scenario) =>
    scenario.levels.map((level) => ({ key: `${scenario.id}.${level}`, scenario, level })),
);
