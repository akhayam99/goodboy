type Params = {
  readonly input: unknown;
  readonly key: string;
};

export const askedFieldOf = ({ input, key }: Params): string | null => {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const value: unknown = Reflect.get(input, key);
  return typeof value === 'string' ? value : null;
};
