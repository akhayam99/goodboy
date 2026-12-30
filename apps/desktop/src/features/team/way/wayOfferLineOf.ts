type Params = {
  readonly label: string;
  readonly count: number;
};

export const wayOfferLineOf = ({ label, count }: Params): string =>
  `${label} can learn how you write from ${count} of your public messages`;
