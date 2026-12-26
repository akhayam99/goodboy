type Params = {
  readonly triesCount: number;
};

const SUFFIX: Readonly<Record<string, string>> = { one: 'st', two: 'nd', few: 'rd' };

const ORDINALS = new Intl.PluralRules('en', { type: 'ordinal' });

export const tryCountTextOf = ({ triesCount }: Params): string | null => {
  if (triesCount === 0) {
    return null;
  }
  const count = triesCount + 1;
  return `${count}${SUFFIX[ORDINALS.select(count)] ?? 'th'} try`;
};
