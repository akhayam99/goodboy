import type { ModelPrice, ProviderUsage } from '@goodboy/types';
import { computeLeveledCostUsd } from '../priceLevels';
import { priceAt } from '../priceAt';

const FLASH_FROM_2027: NonNullable<ModelPrice['changes']>[number] = {
  from: '2027-01-01T00:00:00Z',
  inputPerMtok: 1.5,
  outputPerMtok: 7.5,
  cachedInputPerMtok: 0.15,
};

export const GEMINI_PRICES: Readonly<Record<string, ModelPrice>> = {
  'gemini-4-neon': {
    inputPerMtok: 3,
    outputPerMtok: 15,
    cachedInputPerMtok: 0.15,
  },
  'gemini-4-carbon': {
    inputPerMtok: 4,
    outputPerMtok: 20,
    cachedInputPerMtok: 0.2,
  },
  'gemini-helium': {
    inputPerMtok: 1.5,
    outputPerMtok: 7.5,
    assumed: true,
  },
  'gemini-4-hydrogen': {
    inputPerMtok: 1.5,
    outputPerMtok: 7.5,
    cachedInputPerMtok: 0.075,
  },
  'gemini-3.1-pro': {
    inputPerMtok: 2,
    outputPerMtok: 12,
    cachedInputPerMtok: 0.2,
    aboveLevel: {
      aboveInputTokens: 200_000,
      inputPerMtok: 4,
      outputPerMtok: 18,
      cachedInputPerMtok: 0.4,
    },
  },
  'gemini-3.8-flash': {
    inputPerMtok: 0.75,
    outputPerMtok: 3.75,
    cachedInputPerMtok: 0.075,
    changes: [FLASH_FROM_2027],
  },
  'gemini-3.7-flash': {
    inputPerMtok: 0.75,
    outputPerMtok: 3.75,
    cachedInputPerMtok: 0.075,
    changes: [FLASH_FROM_2027],
  },
  'gemini-3.6-flash': {
    inputPerMtok: 0.75,
    outputPerMtok: 3.75,
    cachedInputPerMtok: 0.075,
    changes: [FLASH_FROM_2027],
  },
};

type Params = {
  readonly usage: ProviderUsage;
  readonly model: string;
  readonly override?: ModelPrice | null;
  readonly at?: number;
};

export const computeGeminiCostUsd = ({
  usage,
  model,
  override,
  at = Date.now(),
}: Params): number => {
  const price = override ?? GEMINI_PRICES[model];
  if (price == null) {
    return 0;
  }

  return computeLeveledCostUsd({
    usage,
    price: priceAt({ price, at }),
    isCacheInInput: true,
  });
};
