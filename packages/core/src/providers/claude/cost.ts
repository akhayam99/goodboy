import type { ModelPrice, ProviderUsage } from '@goodboy/types';
import { computeLeveledCostUsd } from '../priceLevels';

const FABLE_PRICE: ModelPrice = {
  inputPerMtok: 10,
  outputPerMtok: 50,
  cachedInputPerMtok: 1,
};
const FABLE_52_PRICE: ModelPrice = {
  inputPerMtok: 8,
  outputPerMtok: 40,
  cachedInputPerMtok: 0.2,
};
const FABLE_51_PRICE: ModelPrice = {
  inputPerMtok: 10,
  outputPerMtok: 50,
  cachedInputPerMtok: 0.25,
};
const OPUS_PRICE: ModelPrice = {
  inputPerMtok: 5,
  outputPerMtok: 25,
  cachedInputPerMtok: 0.5,
};
const OPUS_55_PRICE: ModelPrice = {
  inputPerMtok: 4,
  outputPerMtok: 20,
  cachedInputPerMtok: 0.2,
};
const SONNET_PRICE: ModelPrice = {
  inputPerMtok: 3,
  outputPerMtok: 15,
  cachedInputPerMtok: 0.3,
};
const SONNET_5_PRICE: ModelPrice = {
  inputPerMtok: 2,
  outputPerMtok: 10,
  cachedInputPerMtok: 0.2,
};
const SONNET_55_PRICE: ModelPrice = {
  inputPerMtok: 2,
  outputPerMtok: 10,
  cachedInputPerMtok: 0.1,
};
const HAIKU_55_PRICE: ModelPrice = {
  inputPerMtok: 0.1,
  outputPerMtok: 0.5,
  cachedInputPerMtok: 0.01,
  aboveLevel: {
    aboveInputTokens: 100_000,
    inputPerMtok: 0.5,
    outputPerMtok: 2.5,
    cachedInputPerMtok: 0.05,
  },
};

export const CLAUDE_PRICES: Record<string, ModelPrice> = {
  'claude-fable-5-2': FABLE_52_PRICE,
  'claude-fable-5-1': FABLE_51_PRICE,
  'claude-fable-5': FABLE_PRICE,
  'claude-opus-5-6': OPUS_55_PRICE,
  'claude-opus-5-5': OPUS_55_PRICE,
  'claude-opus-5': OPUS_PRICE,
  'claude-opus-4-8': OPUS_PRICE,
  'claude-opus-4-7': OPUS_PRICE,
  'claude-opus-4-6': OPUS_PRICE,
  'claude-sonnet-5-6': SONNET_55_PRICE,
  'claude-sonnet-5-5': SONNET_55_PRICE,
  'claude-sonnet-5': SONNET_5_PRICE,
  'claude-sonnet-4-6': SONNET_PRICE,
  'claude-sonnet-4-5': SONNET_PRICE,
  'claude-haiku-5-5': HAIKU_55_PRICE,
  'claude-haiku-4-5': {
    inputPerMtok: 1,
    outputPerMtok: 5,
    cachedInputPerMtok: 0.1,
  },
};

const FALLBACK: ModelPrice = CLAUDE_PRICES['claude-sonnet-4-6']!;

const ONE_HOUR_CACHE_WRITE_FACTOR = 2;

const DATE_SUFFIX = /-\d{8}$/;

type KeyParams = {
  readonly model: string;
};

const priceKeyOf = ({ model }: KeyParams): string => {
  const bracket = model.indexOf('[');
  const bare = (bracket === -1 ? model : model.slice(0, bracket)).trim().toLowerCase();
  const slash = bare.lastIndexOf('/');
  const named = (slash === -1 ? bare : bare.slice(slash + 1)).replaceAll('.', '-');
  const undated = named.replace(DATE_SUFFIX, '');
  return undated.startsWith('claude-') ? undated : `claude-${undated}`;
};

export const claudePriceOf = ({ model }: KeyParams): ModelPrice | null =>
  CLAUDE_PRICES[model] ?? CLAUDE_PRICES[priceKeyOf({ model })] ?? null;

export const priceFor = (model: string): ModelPrice => {
  return claudePriceOf({ model }) ?? FALLBACK;
};

type Params = {
  readonly usage: ProviderUsage;
  readonly model: string;
};

export const computeCostUsd = ({ usage, model }: Params): number => {
  return computeLeveledCostUsd({
    usage,
    price: priceFor(model),
    isCacheInInput: false,
    longCacheWriteFactor: ONE_HOUR_CACHE_WRITE_FACTOR,
  });
};
