import { describe, expect, it } from 'vitest';
import { isPlainCount } from './isPlainCount';

const readOf = (text: string): boolean => {
  const found = /\d+(?:[.,:]\d+)*/.exec(text);
  const from = found?.index ?? 0;
  return isPlainCount({ text, from, to: from + (found?.[0].length ?? 0) });
};

describe('a small plain count', () => {
  it.each([
    'in 7 places',
    'sono 12 file',
    'the places are 7.',
    '(3) of them',
    '99 tests fail',
    '2 people wait',
  ])('is one in "%s"', (text) => {
    expect(readOf(text)).toBe(true);
  });

  it.each([
    '100 places',
    '2026 is late',
    '3.5 of them',
    '15:30 works',
    '15 euro',
    '15 (EUR)',
    'EUR 15',
    '15 CAD',
    'AUD 15',
    '15 kr',
    '15 zł',
    '15 rupees',
    '€15',
    '$ 15',
    '15€',
    '12%',
    '12 %',
    '12 per cent',
    '12 per cento',
    '12 punti percentuali',
    '40 ms',
    '40ms',
    '3 GB',
    '5 giorni',
    '5 million',
    '5k',
    'v12',
    '#88',
    'PO-12',
    '12/2026',
    '12 345',
    '-5 of them',
  ])('is none in "%s"', (text) => {
    expect(readOf(text)).toBe(false);
  });
});
