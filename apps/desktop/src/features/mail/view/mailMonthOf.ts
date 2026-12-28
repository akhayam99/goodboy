import { MAIL_MONTHS } from './MAIL_MONTHS';

type Params = { readonly word: string };

export const mailMonthOf = ({ word }: Params): number =>
  MAIL_MONTHS.findIndex((names) => names.includes(word.toLowerCase()));
