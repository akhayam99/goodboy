import type { MailAmount, MailCurrency } from './mailViewTypes';

type Params = { readonly text: string };

type FoundParams = {
  readonly number: string;
  readonly sign: string;
};

type Found = MailAmount & { readonly at: number };

const MAX_TEXT = 4000;
const CUE_REACH = 30;
const CURRENCIES: ReadonlyMap<string, MailCurrency> = new Map([
  ['€', 'EUR'],
  ['eur', 'EUR'],
  ['$', 'USD'],
  ['usd', 'USD'],
  ['£', 'GBP'],
  ['gbp', 'GBP'],
  ['chf', 'CHF'],
]);
const BEFORE =
  /(€|\$|£|\bEUR|\bUSD|\bGBP|\bCHF)\s{0,2}(\d{1,9}(?:[.,]\d{3}){0,3}(?:[.,]\d{1,2})?)(?!\d)/gi;
const AFTER =
  /(?<![\d.,])(\d{1,9}(?:[.,]\d{3}){0,3}(?:[.,]\d{1,2})?)\s{0,2}(€|\$|£|EUR\b|USD\b|GBP\b|CHF\b)/gi;
const CUE = /(?:total[ei]?|amount|importo|paid|pagato|sent you|inviato)\W/i;
const DECIMALS = /[.,](\d{1,2})$/;

const amountFrom = ({ number, sign }: FoundParams): MailAmount | null => {
  const currency = CURRENCIES.get(sign.toLowerCase());
  if (currency === undefined) {
    return null;
  }
  const decimals = DECIMALS.exec(number)?.[1] ?? '';
  const whole = number.slice(0, number.length - (decimals === '' ? 0 : decimals.length + 1));
  return {
    cents: Number(whole.replaceAll(/\D/g, '')) * 100 + Number(decimals.padEnd(2, '0')),
    currency,
  };
};

export const mailAmountOf = ({ text }: Params): MailAmount | null => {
  const words = text.slice(0, MAX_TEXT);
  const found: ReadonlyArray<Found> = [
    ...[...words.matchAll(BEFORE)].map((match) => ({
      at: match.index,
      amount: amountFrom({ sign: match[1] ?? '', number: match[2] ?? '' }),
    })),
    ...[...words.matchAll(AFTER)].map((match) => ({
      at: match.index,
      amount: amountFrom({ number: match[1] ?? '', sign: match[2] ?? '' }),
    })),
  ]
    .flatMap(({ at, amount }) => (amount === null ? [] : [{ at, ...amount }]))
    .sort((left, right) => left.at - right.at);
  const cued = found.find(({ at }) => CUE.test(words.slice(Math.max(0, at - CUE_REACH), at)));
  const first = cued ?? found[0];
  if (first === undefined) {
    return null;
  }
  const isOnly = found.every(
    ({ cents, currency }) => cents === first.cents && currency === first.currency,
  );
  return cued !== undefined || isOnly ? { cents: first.cents, currency: first.currency } : null;
};
