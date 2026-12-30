type Params = {
  readonly value: unknown;
};

export const filledTextOf = ({ value }: Params): string | null =>
  typeof value === 'string' && value !== '' ? value : null;
