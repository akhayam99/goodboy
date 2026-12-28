import type { MailPerson } from './mailRuleTypes';

type Params = { readonly from: MailPerson };

type TextParams = { readonly text: string };

type MailNameParts = {
  readonly words: ReadonlyArray<string>;
  readonly locals: ReadonlyArray<string>;
  readonly labels: ReadonlyArray<string>;
};

const MAX_NAME = 120;
const MAX_LABELS = 8;
const MARKS = /\p{M}/gu;
const BREAKS = /[^\p{L}\p{N}]+/u;

const nameTokensOf = ({ text }: TextParams): ReadonlyArray<string> =>
  text
    .slice(0, MAX_NAME)
    .normalize('NFKD')
    .replace(MARKS, '')
    .toLowerCase()
    .split(BREAKS)
    .filter((word) => word !== '');

export const mailNamePartsOf = ({ from }: Params): MailNameParts => {
  const at = from.address.lastIndexOf('@');
  const domain = from.address.slice(at + 1).slice(-MAX_NAME);
  return {
    words: from.name.includes('@') ? [] : nameTokensOf({ text: from.name }),
    locals: at === -1 ? [] : nameTokensOf({ text: from.address.slice(0, at) }),
    labels: domain
      .split('.')
      .slice(0, -1)
      .slice(-MAX_LABELS)
      .map((label) => nameTokensOf({ text: label }).join('')),
  };
};
