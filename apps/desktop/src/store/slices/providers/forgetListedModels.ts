import type { ProviderId } from '@goodboy/types';
import type { ListedModelsWrite } from './listedModelsWriter';

type Params = {
  readonly writeListed: ListedModelsWrite;
};

type ForgetParams = {
  readonly providerId: ProviderId;
};

export const forgetListedModels = ({ writeListed }: Params) => {
  return async ({ providerId }: ForgetParams): Promise<void> => {
    await writeListed({
      change: ({ current }) =>
        current.some((entry) => entry.providerId === providerId)
          ? current.filter((entry) => entry.providerId !== providerId)
          : null,
    });
  };
};
