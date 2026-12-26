type Params = {
  readonly draft: string;
};

const TWO_WAYS = /^([1-9]\d{0,2})[.,](\d{3})$/;

export const spendLimitDoubtOf = ({ draft }: Params): string | null => {
  const text = draft.trim();
  const match = TWO_WAYS.exec(text);
  if (match === null) {
    return null;
  }
  const [, whole = '', rest = ''] = match;
  return `${text} can mean ${whole}${rest} or ${Number(Number(`${whole}.${rest}`).toFixed(2))}. Write one of the two.`;
};
