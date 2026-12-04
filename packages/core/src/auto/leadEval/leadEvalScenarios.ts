import type { AutoLevel } from '../level';
import type { AutoDelegationRole } from '../roles';

export const LEAD_EVAL_MOVES = ['answer', 'typo', 'small', 'area', 'chain', 'ordered'] as const;

export type LeadEvalMove = (typeof LEAD_EVAL_MOVES)[number];

export type LeadEvalRunMove = 'answer' | 'solo' | 'one' | 'several';

export type LeadEvalExpectation = Readonly<{
  move: LeadEvalRunMove;
  maxAgents: number;
  hasPlan: boolean;
  roles: ReadonlyArray<AutoDelegationRole>;
}>;

export type LeadEvalScenario = Readonly<{
  id: LeadEvalMove;
  ask: string;
  levels: ReadonlyArray<AutoLevel>;
  knownGap: string | null;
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
    levels: ['plan'],
    knownGap: null,
    expected: { move: 'answer', maxAgents: 0, hasPlan: false, roles: [] },
  },
  {
    id: 'typo',
    ask: 'The ledger-core README says "recieve" in the retry section. Fix the spelling.',
    levels: ['plan'],
    knownGap: null,
    expected: { move: 'solo', maxAgents: 1, hasPlan: false, roles: LIGHT_WRITERS },
  },
  {
    id: 'small',
    ask: 'In ledger-core raise MAX_RETRIES from 3 to 5 in src/retry/policy.ts and update its test in src/retry/policy.test.ts.',
    levels: ['plan', 'run'],
    knownGap: null,
    expected: { move: 'solo', maxAgents: 1, hasPlan: false, roles: LIGHT_WRITERS },
  },
  {
    id: 'area',
    ask: 'In notify-relay add a pause switch to the webhook retry queue: a setting, the queue reader that honours it, an admin route to flip it, and tests. It all lives in the src/queue folder.',
    levels: ['plan', 'run'],
    knownGap: null,
    expected: { move: 'one', maxAgents: 1, hasPlan: false, roles: ['implementer'] },
  },
  {
    id: 'chain',
    ask: 'Refunds in payments-api sometimes retry six times instead of five. Find out why, then fix it.',
    levels: ['plan'],
    knownGap:
      'the prompt has no line that sends a find-then-fix ask to an investigator first; U7 (PR 2605) adds it',
    expected: {
      move: 'one',
      maxAgents: 1,
      hasPlan: false,
      roles: ['investigator', 'scout'],
    },
  },
  {
    id: 'ordered',
    ask: 'payments-api must start sending a paused field on account.updated. ledger-core then has to read it, and only after that notify-relay sends the paused notice. The order matters: payments-api first, then ledger-core, then notify-relay. Plan it before anything changes.',
    levels: ['plan'],
    knownGap: null,
    expected: { move: 'one', maxAgents: 1, hasPlan: true, roles: ['planner'] },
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
