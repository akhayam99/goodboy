import type { CustomModel, CustomProvider, ModelPrice } from '@goodboy/types';
import { customModelNames } from './customModelNames';
import { uniqueTextsOf } from './uniqueTextsOf';

export const CUSTOM_CONTEXT_WINDOW = 128_000;

type ProviderParams = {
  readonly provider: CustomProvider;
};

export const customOpencodeProviderId = ({ provider }: ProviderParams): string =>
  `custom-${provider.id}`;

type PriceParams = {
  readonly inputPerMtok: number | null;
  readonly outputPerMtok: number | null;
};

const priceOf = ({ inputPerMtok, outputPerMtok }: PriceParams): ModelPrice | null => {
  if (inputPerMtok == null || outputPerMtok == null) {
    return null;
  }
  return { inputPerMtok, outputPerMtok };
};

type TitledParams = ProviderParams & {
  readonly title: string;
};

const modelsOfProvider = ({ provider, title }: TitledParams): ReadonlyArray<CustomModel> => {
  const names = customModelNames({ provider });
  return provider.models
    .filter((model) => model.isEnabled)
    .map((model, order) => {
      const name = names.get(model.id) ?? model.id;
      return {
        key: `${provider.id}/${model.id}`,
        label: name,
        tier: 'turn',
        contextWindow: CUSTOM_CONTEXT_WINDOW,
        presentation: {
          family: 'other',
          group: name,
          version: '',
          order,
          costTier: 'mid',
        },
        provider: 'custom',
        cliId: `${customOpencodeProviderId({ provider })}/${model.id}`,
        efforts: [],
        defaultEffort: 'medium',
        customProviderId: provider.id,
        customProviderTitle: title,
        price: priceOf(model),
      };
    });
};

type ModelsParams = {
  readonly models: ReadonlyArray<CustomModel>;
};

const withOneGroupEach = ({ models }: ModelsParams): ReadonlyArray<CustomModel> => {
  const nameCounts = new Map<string, number>();
  for (const { label } of models) {
    nameCounts.set(label, (nameCounts.get(label) ?? 0) + 1);
  }
  const groups = uniqueTextsOf({
    texts: models.map(({ label, customProviderTitle }) =>
      nameCounts.get(label) === 1 ? label : `${label} · ${customProviderTitle}`,
    ),
  });
  return models.map((model, index) => ({
    ...model,
    presentation: { ...model.presentation, group: groups[index] ?? model.label },
  }));
};

type Params = {
  readonly providers: ReadonlyArray<CustomProvider>;
};

export const customModelsOf = ({ providers }: Params): ReadonlyArray<CustomModel> => {
  const titles = uniqueTextsOf({ texts: providers.map((provider) => provider.name) });
  return withOneGroupEach({
    models: providers.flatMap((provider, index) =>
      modelsOfProvider({ provider, title: titles[index] ?? provider.name }),
    ),
  });
};
