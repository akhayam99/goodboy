import type { CustomModel, CustomProvider, ModelPrice } from '@goodboy/types';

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

export const customModelsOf = ({ provider }: ProviderParams): ReadonlyArray<CustomModel> =>
  provider.models
    .filter((model) => model.isEnabled)
    .map((model, order) => ({
      key: `${provider.id}/${model.id}`,
      label: model.label,
      tier: 'turn',
      contextWindow: CUSTOM_CONTEXT_WINDOW,
      presentation: {
        family: 'other',
        group: provider.name,
        version: '',
        order,
        costTier: 'mid',
      },
      provider: 'custom',
      cliId: `${customOpencodeProviderId({ provider })}/${model.id}`,
      efforts: [],
      defaultEffort: 'medium',
      customProviderId: provider.id,
      price: priceOf(model),
    }));
