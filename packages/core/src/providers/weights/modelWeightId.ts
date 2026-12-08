import type { ModelKey, ProviderId } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly key: ModelKey;
};

export const modelWeightId = ({ provider, key }: Params): string => `${provider}:${key}`;
