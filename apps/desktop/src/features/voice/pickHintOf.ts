type Params = {
  readonly count: number;
  readonly isSpoken: boolean;
};

export const pickHintOf = ({ count, isSpoken }: Params): string => {
  const keys = count === 2 ? 'press 1 or 2' : `press 1 to ${count}`;
  return isSpoken ? `Say the number or ${keys}` : `${keys.charAt(0).toUpperCase()}${keys.slice(1)}`;
};
