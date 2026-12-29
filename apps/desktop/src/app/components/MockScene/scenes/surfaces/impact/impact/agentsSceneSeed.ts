import type { TurnRoleEntry, TurnRoleInsight } from '@goodboy/db';
import type { ModelOutcomeRow } from '@goodboy/db/model-outcomes';
import type { ImpactRouting } from '../../../../../../../features/impact/hooks/useImpactRouting';
import type { ImpactRead } from '../../../../../../../features/impact/hooks/useImpactRead';

const noop = (): void => undefined;

const OUTCOMES: ReadonlyArray<ModelOutcomeRow> = [
  {
    role: 'implementer',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    checkedJobs: 31,
    firstGreenJobs: 24,
  },
  {
    role: 'implementer',
    provider: 'codex',
    model: 'gpt-5.6-sol',
    checkedJobs: 12,
    firstGreenJobs: 8,
  },
];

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
        turns: 61,
        pricedTurns: 61,
        costUsd: 48.1,
        failedTurns: 3,
        efforts: [{ effort: 'medium', turns: 61 }],
      },
      {
        provider: 'codex',
        model: 'gpt-5.6-sol',
        turns: 27,
        pricedTurns: 27,
        costUsd: 25.7,
        failedTurns: 1,
        efforts: [{ effort: 'high', turns: 27 }],
      },
      {
        provider: 'anthropic',
        model: 'claude-haiku-5-5',
        turns: 6,
        pricedTurns: 6,
        costUsd: 7.5,
        failedTurns: 0,
        efforts: [{ effort: 'low', turns: 6 }],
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

export const AGENTS_SCENE_READ: ImpactRead<ReadonlyArray<ModelOutcomeRow>> = {
  result: { data: OUTCOMES, error: null },
  isLoading: false,
  retry: noop,
};
