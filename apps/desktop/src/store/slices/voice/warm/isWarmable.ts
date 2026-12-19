import type { TaskModelPreference } from '@goodboy/types';

type Params = {
  readonly model: TaskModelPreference;
};

export const isWarmable = ({ model }: Params): boolean => model.providerId === 'anthropic';
