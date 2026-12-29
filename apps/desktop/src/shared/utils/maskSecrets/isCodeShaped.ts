type Params = {
  readonly found: string;
  readonly isNamed: boolean;
};

const HYPHENATED = /^([A-Z0-9]{2,5})-([A-Z0-9]{2,5})$/;
const DIGITS = /^\d+$/;
const LETTERS = /^[A-Z]+$/;
const COUPON = /^[A-Z]{3,}\d{1,2}$/;

export const isCodeShaped = ({ found, isNamed }: Params): boolean => {
  if (isNamed) {
    return true;
  }
  const parts = HYPHENATED.exec(found);
  if (parts === null) {
    return !COUPON.test(found);
  }
  const [, left = '', right = ''] = parts;
  if (DIGITS.test(left) && DIGITS.test(right)) {
    return true;
  }
  const isTicket =
    (LETTERS.test(left) && DIGITS.test(right)) || (DIGITS.test(left) && LETTERS.test(right));
  return !isTicket && !(LETTERS.test(left) && LETTERS.test(right));
};
