import type { ProviderId } from '@goodboy/types';

export const AUTO_RESUMING_PROVIDERS = ['anthropic'] as const satisfies ReadonlyArray<ProviderId>;

type ProviderParams = {
  readonly provider: string;
};

export const isAutoProviderResuming = ({ provider }: ProviderParams): boolean =>
  AUTO_RESUMING_PROVIDERS.some((candidate) => candidate === provider);
