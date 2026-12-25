// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { imitationOf } from './imitationOf';
import { MAIL_BRANDS } from './MAIL_BRANDS';
import { mailAmountOf } from './mailAmountOf';
import { MAIL_FACT_WORDS } from './MAIL_FACT_WORDS';
import { punycodeLabelOf } from './punycodeLabelOf';
import { mailMessageOf } from './testing/mailMessageOf';

const HOSTILE = [
  '1.'.repeat(20_000),
  '€ '.repeat(20_000),
  '1,000'.repeat(10_000),
  'arriving on by '.repeat(5000),
  'paid to '.repeat(5000),
  'Paid '.repeat(5000),
  'Aa '.repeat(20_000),
  'today '.repeat(10_000),
  'between 9:00 '.repeat(5000),
  'a'.repeat(100_000),
  ' '.repeat(100_000),
];

describe('mail view on hostile input', () => {
  it('reads amounts and facts in bounded time', () => {
    const started = performance.now();
    for (const text of HOSTILE) {
      const words = text.slice(0, 4000);
      mailAmountOf({ text });
      Object.values(MAIL_FACT_WORDS).forEach((pattern) => pattern.exec(words));
    }

    expect(performance.now() - started).toBeLessThan(1500);
  });

  it('judges a hostile sender in bounded time', () => {
    const started = performance.now();
    for (const text of HOSTILE) {
      imitationOf({
        message: mailMessageOf({ from: `a@${text}.example`, name: text }),
        knownPeople: [{ name: 'Nora Vale', address: 'nora@northwind.example' }],
        knownBrands: MAIL_BRANDS,
      });
    }
    punycodeLabelOf({ label: `xn--${'9'.repeat(59)}` });

    expect(performance.now() - started).toBeLessThan(1500);
  });
});
