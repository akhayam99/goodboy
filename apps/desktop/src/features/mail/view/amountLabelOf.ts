import { APP_LOCALE } from '../../../shared/utils/appLocale';
import type { MailAmount, MailCurrency } from './mailViewTypes';

const FORMS = {
  EUR: { before: '', after: ' €' },
  USD: { before: '$', after: '' },
  GBP: { before: '£', after: '' },
  CHF: { before: 'CHF ', after: '' },
} as const satisfies Record<MailCurrency, { readonly before: string; readonly after: string }>;

export const amountLabelOf = ({ cents, currency }: MailAmount): string => {
  const { before, after } = FORMS[currency];
  const digits = new Intl.NumberFormat(APP_LOCALE, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
  return `${before}${digits}${after}`;
};
