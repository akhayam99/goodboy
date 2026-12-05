type Params = {
  readonly input: unknown;
};

export const askedCommandOf = ({ input }: Params): string | null => {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const value: unknown = Reflect.get(input, 'command');
  return typeof value === 'string' ? value : null;
};
