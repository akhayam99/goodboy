export type Guest = {
  readonly name: string;
  readonly email: string | null;
};

type Params = {
  readonly guest: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_SEPARATORS = /[._+-]+/;

type WordParams = {
  readonly word: string;
};

const capitalised = ({ word }: WordParams): string =>
  word.length === 0 ? word : `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

export const guestOf = ({ guest }: Params): Guest => {
  const text = guest.trim();
  if (!EMAIL.test(text)) {
    return { name: text, email: null };
  }
  const local = text.slice(0, text.indexOf('@'));
  const words = local.split(NAME_SEPARATORS).filter((word) => word !== '');
  return { name: words.map((word) => capitalised({ word })).join(' '), email: text };
};
