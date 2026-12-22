import { MODEL_CATALOGS } from '@goodboy/core/providers';
import type { ModelKey, ProviderId } from '@goodboy/types';
import { isSameUnavailableModel } from './isSameUnavailableModel';
import type { UnavailableModel } from './unavailableModelsSetting';
import type { UnavailableModelsWrite } from './unavailableModelsWriter';

type Params = {
  readonly write: UnavailableModelsWrite;
};

type Refusal = {
  readonly providerId: ProviderId;
  readonly accountId: string;
  readonly modelKey: ModelKey;
  readonly plan: string | null;
  readonly checkedAt: number;
};

export const learnAccountModelsUnavailable = ({ write }: Params) => {
  return async ({ providerId, accountId, modelKey, plan, checkedAt }: Refusal): Promise<void> => {
    const learned = MODEL_CATALOGS[providerId]
      .filter((model) => model.tier !== 'cheap' || model.key === modelKey)
      .map((model): UnavailableModel => ({
        providerId,
        accountId,
        modelKey: model.key,
        plan,
        source: 'refused',
        checkedAt,
      }));
    await write({
      change: ({ current }) => [
        ...current.filter(
          (entry) => !learned.some((model) => isSameUnavailableModel({ entry, model })),
        ),
        ...learned,
      ],
    });
  };
};
