import type { ProviderId, ProviderPolicy } from '@goodboy/types';

export type RefusedEntry = {
  readonly providerId: ProviderId;
  readonly modelKey: string;
};

export type SavedOrder = {
  readonly policy: ProviderPolicy;
  readonly hiddenModels: { readonly [providerId: string]: ReadonlyArray<string> };
  readonly refused: ReadonlyArray<RefusedEntry>;
};
