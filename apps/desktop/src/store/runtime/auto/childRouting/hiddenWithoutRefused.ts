import type { HiddenModels } from '@goodboy/core/providers';
import { PROVIDER_IDS } from '@goodboy/types';

type Params = {
  readonly blocked: HiddenModels;
  readonly refused: HiddenModels;
};

export const hiddenWithoutRefused = ({ blocked, refused }: Params): HiddenModels =>
  Object.fromEntries(
    PROVIDER_IDS.flatMap((provider) => {
      const models = blocked[provider];
      if (models === undefined) {
        return [];
      }
      const refusedKeys = new Set(refused[provider] ?? []);
      return [[provider, models.filter((model) => !refusedKeys.has(model))]];
    }),
  );
