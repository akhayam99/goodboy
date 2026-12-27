import type { TurnRoleEntry, TurnRoleInsight } from '@goodboy/db';
import type { ModelOutcomeRow, ModelOutcomes } from '@goodboy/db/model-outcomes';
import type { ImpactRouting } from '../../../../../../../features/impact/hooks/useImpactRouting';
import type { ImpactRead } from '../../../../../../../features/impact/hooks/useImpactRead';

const noop = (): void => undefined;

const NO_JOBS = {
  knownDifficultyJobs: 0,
  heavyJobs: 0,
  checkedJobs: 0,
  firstGreenJobs: 0,
  completedJobs: 0,
  continuedJobs: 0,
  unfinishedJobs: 0,
  pricedJobs: 0,
  pricedGreenJobs: 0,
  pricedCostUsd: 0,
} satisfies Partial<ModelOutcomeRow>;

const ROWS: ReadonlyArray<ModelOutcomeRow> = [
  {
    role: 'implementer',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    jobs: 46,
    knownDifficultyJobs: 44,
    heavyJobs: 9,
    checkedJobs: 31,
    firstGreenJobs: 24,
    completedJobs: 42,
    continuedJobs: 13,
    unfinishedJobs: 3,
    pricedJobs: 22,
    pricedGreenJobs: 20,
    pricedCostUsd: 27.4,
  },
  {
    role: 'implementer',
    provider: 'anthropic',
    model: 'claude-opus-5-5',
    jobs: 18,
    knownDifficultyJobs: 18,
    heavyJobs: 15,
    checkedJobs: 12,
    firstGreenJobs: 9,
    completedJobs: 16,
    continuedJobs: 6,
    unfinishedJobs: 1,
    pricedJobs: 11,
    pricedGreenJobs: 10,
    pricedCostUsd: 38.9,
  },
  {
    ...NO_JOBS,
    role: 'implementer',
    provider: 'codex',
    model: 'gpt-5.6-sol',
    jobs: 6,
    checkedJobs: 4,
    firstGreenJobs: 4,
    completedJobs: 5,
    continuedJobs: 1,
    unfinishedJobs: 1,
    pricedJobs: 3,
    pricedGreenJobs: 3,
    pricedCostUsd: 2.1,
  },
  {
    ...NO_JOBS,
    role: 'tester',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    jobs: 14,
    checkedJobs: 11,
    firstGreenJobs: 10,
    completedJobs: 14,
    continuedJobs: 2,
  },
  {
    ...NO_JOBS,
    role: 'docs',
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    jobs: 3,
    completedJobs: 3,
  },
];

const AGENTS_SCENE_OUTCOMES: ModelOutcomes = {
  jobs: ROWS.reduce((sum, row) => sum + row.jobs, 0),
  verdictJobs: 63,
  checkedJobs: ROWS.reduce((sum, row) => sum + row.checkedJobs, 0),
  movedJobs: 3,
  rows: ROWS,
};

type RoleParams = Pick<TurnRoleEntry, 'role' | 'turns' | 'models'> & {
  readonly costUsd: number;
};

const roleOf = ({ role, turns, models, costUsd }: RoleParams): TurnRoleEntry => ({
  role,
  turns,
  models,
  costUsd,
  pricedTurns: turns,
  costPerTurnUsd: costUsd / turns,
  failedTurns: 0,
  efforts: [{ effort: 'medium', turns }],
  knownTurns: turns,
  pinnedTurns: 0,
  leadPickTurns: turns,
  fallbackTurns: 0,
  bestTurns: 0,
});

const ROLES: ReadonlyArray<TurnRoleEntry> = [
  roleOf({
    role: 'implementer',
    turns: 94,
    costUsd: 81.3,
    models: [
      {
        provider: 'anthropic',
        model: 'claude-sonnet-5-5',
        turns: 94,
        pricedTurns: 94,
        costUsd: 81.3,
        failedTurns: 4,
        efforts: [{ effort: 'medium', turns: 94 }],
      },
    ],
  }),
  roleOf({
    role: 'tester',
    turns: 17,
    costUsd: 9.6,
    models: [
      {
        provider: 'anthropic',
        model: 'claude-sonnet-5-5',
        turns: 17,
        pricedTurns: 17,
        costUsd: 9.6,
        failedTurns: 0,
        efforts: [{ effort: 'medium', turns: 17 }],
      },
    ],
  }),
];

const AGENTS_SCENE_INSIGHT: TurnRoleInsight = {
  turns: 111,
  pricedTurns: 111,
  costUsd: 90.9,
  costPerTurnUsd: 90.9 / 111,
  knownTurns: 111,
  pinnedTurns: 0,
  leadPickTurns: 111,
  fallbackTurns: 0,
  bestTurns: 0,
  firstTurnAtMs: null,
  roles: ROLES,
  models: ROLES.flatMap((entry) => entry.models),
  efforts: [{ effort: 'medium', turns: 111 }],
};

export const AGENTS_SCENE_ROUTING: ImpactRouting = {
  insight: { data: AGENTS_SCENE_INSIGHT, error: null },
  isLoading: false,
  retry: noop,
};

export const AGENTS_SCENE_READ: ImpactRead<ModelOutcomes> = {
  result: { data: AGENTS_SCENE_OUTCOMES, error: null },
  isLoading: false,
  retry: noop,
};
