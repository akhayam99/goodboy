import type { ProviderId } from '@goodboy/types';
import type { UnavailableModel } from './unavailableModelsSetting';
import type { UnavailableModelsWrite } from './unavailableModelsWriter';

type Params = {
  readonly write: UnavailableModelsWrite;
};

type PlanChange = {
  readonly providerId: ProviderId;
  readonly plan: string;
};

type StaleParams = PlanChange & {
  readonly entry: UnavailableModel;
};

const isStale = ({ entry, providerId, plan }: StaleParams): boolean =>
  entry.providerId === providerId && entry.plan !== null && entry.plan !== plan;

export const clearModelsOfOtherPlan = ({ write }: Params) => {
  return async ({ providerId, plan }: PlanChange): Promise<void> => {
    await write({
      change: ({ current }) =>
        current.some((entry) => isStale({ entry, providerId, plan }))
          ? current.filter((entry) => !isStale({ entry, providerId, plan }))
          : null,
    });
  };
};
