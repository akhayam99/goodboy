import type { ProviderId } from '@goodboy/types';
import type { UnavailableModel } from './unavailableModelsSetting';
import type { UnavailableModelsWrite } from './unavailableModelsWriter';

type Params = {
  readonly write: UnavailableModelsWrite;
};

type Account = {
  readonly providerId: ProviderId;
  readonly accountId: string;
};

type RefusedParams = Account & {
  readonly entry: UnavailableModel;
};

const isRefusedFor = ({ entry, providerId, accountId }: RefusedParams): boolean =>
  entry.source === 'refused' && entry.providerId === providerId && entry.accountId === accountId;

export const clearRefusedModels = ({ write }: Params) => {
  return async ({ providerId, accountId }: Account): Promise<void> => {
    await write({
      change: ({ current }) =>
        current.some((entry) => isRefusedFor({ entry, providerId, accountId }))
          ? current.filter((entry) => !isRefusedFor({ entry, providerId, accountId }))
          : null,
    });
  };
};
