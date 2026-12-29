import { MAIL_MONTHS } from './MAIL_MONTHS';

export const MAIL_MONTH_WORD = MAIL_MONTHS.flat()
  .sort((left, right) => right.length - left.length)
  .join('|');
