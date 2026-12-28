import { ownTextOf } from './ownTextOf';

type Params = { readonly text: string };

const MAX_OWN = 4000;
const MOSTLY_OWN = 3800;
const MAX_END = 2000;

export const mailClosingOf = ({ text }: Params): string => {
  const own = ownTextOf({ text });
  if (text.length <= MAX_OWN || own.length < MOSTLY_OWN) {
    return own;
  }
  return `${own}\n${text.slice(MAX_OWN).slice(-MAX_END)}`;
};
