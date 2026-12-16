import {
  isAutoChildProvider,
  isAutoGitUnconfined,
  isAutoOwnProvider,
  isAutoWriterUnconfined,
  type AutoDelegationRole,
} from '@goodboy/core/auto';
import type {
  OrchestratorModelOption,
  WorkflowRoutingAvailabilitySnapshot,
} from '@goodboy/core/orchestrator';
import { limitsChipOf, selectableModels, type HiddenModels } from '@goodboy/core/providers';
import type { ProviderId, ProviderLimitWindowKind, ProviderLimits } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
import type { ProviderCooldowns } from '../../../../features/providers/routing';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { formatIntl } from '../../../../shared/utils/time/formatIntl';

type Params = Readonly<{
  role: AutoDelegationRole;
  connected: ReadonlyArray<ProviderId>;
  pool: ReadonlyArray<ProviderId>;
  availability: WorkflowRoutingAvailabilitySnapshot;
  menu: ReadonlyArray<OrchestratorModelOption>;
  cooldowns: ProviderCooldowns;
  atLimit?: ReadonlyArray<ProviderId>;
  limits?: Readonly<Partial<Record<ProviderId, ProviderLimits>>>;
  hidden?: HiddenModels;
  refused?: HiddenModels;
  nowMs: number;
  weight?: WeightClass;
  offer?: WeightClass | null;
}>;

const FIX = 'Change providers or visible models in Settings › Models.';

type ProviderBlockParams = Omit<Params, 'connected' | 'offer'> & Readonly<{ provider: ProviderId }>;

const WINDOW_LABEL: Readonly<Record<ProviderLimitWindowKind, string>> = {
  fiveHour: 'five-hour limit',
  weekly: 'weekly limit',
  weeklyModel: 'weekly limit for one model',
};

type LimitParams = {
  readonly provider: ProviderId;
  readonly limits: NonNullable<Params['limits']>;
  readonly nowMs: number;
};

const limitReasonOf = ({ provider, limits, nowMs }: LimitParams): string => {
  const chip = limitsChipOf({ providerId: provider, limits: limits[provider], nowMs });
  if (chip.window === null) {
    return 'usage limit reached';
  }
  const label = WINDOW_LABEL[chip.window.kind];
  if (chip.resetsAt === null) {
    return `${label} reached`;
  }
  const until =
    chip.window.kind === 'fiveHour'
      ? formatClock({ at: chip.resetsAt })
      : formatIntl({
          at: chip.resetsAt,
          options: { weekday: 'short', hour: '2-digit', minute: '2-digit' },
        });
  return `${label} until ${until}`;
};

type MissingParams = {
  readonly provider: ProviderId;
  readonly hidden: HiddenModels;
  readonly refused: HiddenModels;
};

const missingModelsReasonOf = ({ provider, hidden, refused }: MissingParams): string => {
  const shown = selectableModels({ provider, hidden });
  if (shown.length === 0) {
    return 'every model is hidden in Settings';
  }
  const gone = refused[provider] ?? [];
  if (shown.every((model) => gone.includes(model.key))) {
    return 'plan does not offer these models';
  }
  return 'no visible model';
};

const providerBlockOf = ({
  provider,
  role,
  pool,
  availability,
  menu,
  cooldowns,
  atLimit = [],
  limits = {},
  hidden = {},
  refused = {},
  nowMs,
  weight,
}: ProviderBlockParams): string => {
  if (!isAutoChildProvider({ provider, role })) {
    if (role === 'git' && isAutoGitUnconfined({ provider })) {
      return 'cannot limit its shell to git commands, so it never runs the git agent';
    }
    return isAutoWriterUnconfined({ provider })
      ? 'cannot be confined to a worktree, so it never writes code for Auto'
      : 'cannot be confined for Auto';
  }
  if (!pool.includes(provider)) {
    return 'turned off for this workspace';
  }
  const until = cooldowns[provider];
  if (until !== undefined && until > nowMs) {
    return `usage limit until ${formatClock({ at: until })}`;
  }
  if (availability.budgetBlockedProviders.includes(provider)) {
    return 'budget reached';
  }
  if (atLimit.includes(provider)) {
    return limitReasonOf({ provider, limits, nowMs });
  }
  if (!menu.some((option) => option.provider === provider)) {
    return missingModelsReasonOf({ provider, hidden, refused });
  }
  return weight === undefined
    ? `no model set for the ${role} role`
    : `no ${weight} model can run for the ${role} role`;
};

export const childRoutingRefusal = ({ connected, offer = null, ...rest }: Params): string => {
  if (rest.availability.isSessionBudgetBlocked) {
    return 'This conversation reached its spending limit. Raise it to start more agents.';
  }
  const candidates = connected.filter((provider) => isAutoOwnProvider({ provider }));
  if (candidates.length === 0) {
    return `No provider the Lead can use is connected. ${FIX}`;
  }
  const lines = candidates.map(
    (provider) => `${PROVIDER_LABEL[provider]}: ${providerBlockOf({ ...rest, provider })}.`,
  );
  const named = rest.weight === undefined ? '' : `${rest.weight} `;
  const next = offer === null ? '' : ` A ${offer} model has room: ask again with weight ${offer}.`;
  return `No ${named}model can take the ${rest.role} role. ${lines.join(' ')}${next} ${FIX}`;
};
