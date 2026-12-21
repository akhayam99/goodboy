import { PROVIDER_FAILOVER_CLASSES } from './failover';

export const AUTO_INFRASTRUCTURE_REASONS: ReadonlyArray<string> = [
  'model_not_available',
  'kickoff_failed',
  'process_error',
  'app_error',
  ...PROVIDER_FAILOVER_CLASSES,
];

type Params = {
  readonly reason: string | null;
};

export const isAutoInfrastructureReason = ({ reason }: Params): boolean =>
  reason !== null && AUTO_INFRASTRUCTURE_REASONS.includes(reason);

const PLAIN_PHRASE: Readonly<Record<string, string>> = {
  model_not_available: 'its model is not on this account, not a fault of the brief',
  authentication: 'its provider needs a sign-in, not a fault of the brief',
  kickoff_failed: 'it never started, not a fault of the brief',
  process_error: 'its process stopped, not a fault of the brief',
  app_error: 'Goodboy hit an internal error and stopped it, not a fault of its agent or the brief',
  usage_limit: 'its provider hit a usage limit, not a fault of the brief',
  rate_limit: 'its provider is rate limited, not a fault of the brief',
  unreachable: 'its provider was unreachable, not a fault of the brief',
};

export const infrastructurePhraseOf = ({ reason }: Params): string | null =>
  reason === null ? null : (PLAIN_PHRASE[reason] ?? null);
