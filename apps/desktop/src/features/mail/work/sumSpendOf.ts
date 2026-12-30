import type { UsageSpend } from './usageSpendOf';

type Params = { readonly spends: ReadonlyArray<UsageSpend> };

type AmountParams = { readonly amounts: ReadonlyArray<number | null> };

const knownSumOf = ({ amounts }: AmountParams): number | null => {
  const known = amounts.filter((amount): amount is number => amount !== null);
  return known.length === 0 || known.length < amounts.length
    ? null
    : known.reduce((sum, amount) => sum + amount, 0);
};

export const sumSpendOf = ({ spends }: Params): UsageSpend => ({
  usd: knownSumOf({ amounts: spends.map(({ usd }) => usd) }),
  tokens: knownSumOf({ amounts: spends.map(({ tokens }) => tokens) }),
});
