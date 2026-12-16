type Params = {
  readonly amount: number;
};

export const usdOf = ({ amount }: Params): string => `$${amount.toFixed(2)}`;
