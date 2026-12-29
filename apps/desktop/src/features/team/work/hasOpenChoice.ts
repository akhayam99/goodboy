import { withoutCode } from './withoutCode';

type Params = { readonly text: string };

const BRACKET = /[[\]［］]/;
const CHOICE_AS_CODE = /`\[[^\]`\n\p{L}]*\p{L}[^\]`\n]*\]`/u;

export const hasOpenChoice = ({ text }: Params): boolean =>
  CHOICE_AS_CODE.test(text) || BRACKET.test(withoutCode({ text }));
