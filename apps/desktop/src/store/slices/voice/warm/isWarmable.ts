import { providerFlags } from '@goodboy/core/providers';
import type { TaskModelPreference } from '@goodboy/types';

type Params = {
  readonly model: TaskModelPreference;
};

export const isWarmable = ({ model }: Params): boolean =>
  providerFlags({ id: model.providerId }).warmTransport !== null;
