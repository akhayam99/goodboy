export type Guest = {
  readonly name: string;
  readonly email: string | null;
};

type Params = {
  readonly guest: string;
};

const NAME_SEPARATORS = /[._+-]+/;
const WHITESPACE = /\s/;

type WordParams = {
  readonly word: string;
};

const capitalised = ({ word }: WordParams): string =>
  word.length === 0 ? word : `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

type AddressParams = {
  readonly text: string;
};

const isAddress = ({ text }: AddressParams): boolean => {
  const parts = text.split('@');
  const [local, domain] = parts;
  if (parts.length !== 2 || local === undefined || domain === undefined) {
    return false;
  }
  const dot = domain.indexOf('.');
  return local.length > 0 && dot > 0 && !domain.endsWith('.') && !WHITESPACE.test(text);
};

export const guestOf = ({ guest }: Params): Guest => {
  const text = guest.trim();
  if (!isAddress({ text })) {
    return { name: text, email: null };
  }
  const local = text.slice(0, text.indexOf('@'));
  const words = local.split(NAME_SEPARATORS).filter((word) => word !== '');
  return { name: words.map((word) => capitalised({ word })).join(' '), email: text };
};
