import type { ProviderId } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly model: string;
};

export const modelMenuName = ({ provider, model }: Params): string => `${provider}/${model}`;
