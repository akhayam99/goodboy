import type { ProviderErrorClassification } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';

export type ProviderOut = Readonly<{
  providerId: ProviderId;
  cause: ProviderErrorClassification;
  reason: string | null;
}>;

export type ProviderStandIn = Readonly<{
  out: ProviderOut;
  answeredBy: ProviderId;
}>;

export type HelperFailure = Readonly<{
  line: string;
  detail: string | null;
  signIn: ProviderId | null;
}>;
