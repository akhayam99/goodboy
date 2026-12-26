type Params = {
  readonly days: number;
};

type DigitsParams = {
  readonly value: number;
};

const twoDigits = ({ value }: DigitsParams): string => String(value).padStart(2, '0');

export const dateInDays = ({ days }: Params): string => {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${date.getFullYear()}-${twoDigits({ value: date.getMonth() + 1 })}-${twoDigits({ value: date.getDate() })}`;
};
