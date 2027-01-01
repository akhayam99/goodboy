type Params = {
  readonly value: string;
};

const MIN_KEY = 8;
const MIN_MIXED_CASE = 20;
const MIN_TURNS = 2;
const MIN_DIGITS = 3;
const KEY_CHARACTERS = /^[A-Za-z0-9!@#$%^&*+/=~_.-]+$/;
const SYMBOL = /[!@#$%^&*+=~]/;
const TURN = /[A-Za-z][0-9]|[0-9][A-Za-z]/g;
const KNOWN_NAME =
  /^(?:sha|md|aes|hs|rs|es|ps|ed|x|utf|utf-|base|argon|pbkdf|bcrypt|oauth|http|ipv|tls|p|v|h|rsa|ecdsa|hmac|scrypt|ripemd|blake)[0-9]{1,4}[a-z]{0,4}$/i;

const turnsIn = ({ value }: Params): number => {
  let turns = 0;
  for (let index = 1; index < value.length; index += 1) {
    const pair = value.slice(index - 1, index + 1);
    TURN.lastIndex = 0;
    turns += TURN.test(pair) ? 1 : 0;
  }
  return turns;
};

const isPlainSegment = ({ value }: Params): boolean =>
  value === '' ||
  /^[A-Za-z]+$/.test(value) ||
  /^[0-9]{1,4}$/.test(value) ||
  /^[A-Za-z]{1,12}[0-9]{1,2}$/.test(value) ||
  KNOWN_NAME.test(value);

export const looksLikeKey = ({ value }: Params): boolean => {
  if (value.length < MIN_KEY || !KEY_CHARACTERS.test(value)) {
    return false;
  }
  const hasLetter = /[A-Za-z]/.test(value);
  const digits = value.replace(/[^0-9]/g, '').length;
  if (!hasLetter) {
    return false;
  }
  if (digits === 0) {
    return (
      value.length >= MIN_MIXED_CASE &&
      /^[A-Za-z]+={0,2}$/.test(value) &&
      /[A-Z]{2}/.test(value) &&
      /[a-z][A-Z]/.test(value)
    );
  }
  if (value.split(/[-_./]/).every((segment) => isPlainSegment({ value: segment }))) {
    return false;
  }
  return turnsIn({ value }) >= MIN_TURNS || digits >= MIN_DIGITS || SYMBOL.test(value);
};
