import type { ProviderId } from '@goodboy/types';

export const READ_ONLY_UNENFORCED_PROVIDERS = [
  'opencode',
  'openrouter',
  'moonshot',
  'custom',
  'acp',
] as const satisfies ReadonlyArray<ProviderId>;

export const AUTO_RESUMING_PROVIDERS = ['anthropic'] as const satisfies ReadonlyArray<ProviderId>;

export const AUTO_GIT_CONFINED_PROVIDERS = [
  'anthropic',
] as const satisfies ReadonlyArray<ProviderId>;

type ProviderParams = {
  readonly provider: string;
};

export const isAutoProviderResuming = ({ provider }: ProviderParams): boolean =>
  AUTO_RESUMING_PROVIDERS.some((candidate) => candidate === provider);

export const isAutoGitConfined = ({ provider }: ProviderParams): boolean =>
  AUTO_GIT_CONFINED_PROVIDERS.some((candidate) => candidate === provider);

export const isReadOnlyEnforced = ({ provider }: ProviderParams): boolean =>
  !READ_ONLY_UNENFORCED_PROVIDERS.some((candidate) => candidate === provider);
