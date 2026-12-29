import type { CustomProvider, ModelKey } from '@goodboy/types';

type Params = {
  readonly providers: ReadonlyArray<CustomProvider>;
};

export const modelsOffByOldRule = ({ providers }: Params): ReadonlyArray<ModelKey> => {
  const models = providers.flatMap((provider) =>
    provider.models
      .filter((model) => model.isEnabled)
      .map((model, order) => ({ name: provider.name, key: `${provider.id}/${model.id}`, order })),
  );
  const newestByName = new Map<string, (typeof models)[number]>();
  for (const model of models) {
    const newest = newestByName.get(model.name);
    if (newest === undefined || model.order > newest.order) {
      newestByName.set(model.name, model);
    }
  }
  return models
    .filter((model) => newestByName.get(model.name)?.key !== model.key)
    .map((model) => model.key);
};
