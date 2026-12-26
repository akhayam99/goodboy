// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mailAmountOf } from './mailAmountOf';
import { moneyFactOf } from './moneyFactOf';
import { parcelFactOf } from './parcelFactOf';
import { punycodeLabelOf } from './punycodeLabelOf';
import { MAIL_NOW, mailMessageOf } from './testing/mailMessageOf';

describe('mailAmountOf', () => {
  it.each([
    ['Total 1.234,56 €', 123_456, 'EUR'],
    ['You paid $1,200.50 today', 120_050, 'USD'],
    ['CHF 40', 4000, 'CHF'],
    ['Shipping 3.00 €, total 54.80 €', 5480, 'EUR'],
  ])('reads %s', (text, cents, currency) => {
    expect(mailAmountOf({ text })).toEqual({ cents, currency });
  });

  it('reads nothing when two amounts meet and no word picks one', () => {
    expect(mailAmountOf({ text: '3.00 € and 5.00 €' })).toBeNull();
    expect(mailAmountOf({ text: 'Order 12345' })).toBeNull();
  });
});

describe('the facts of a mail', () => {
  it('writes money that came in with a plus', () => {
    const message = mailMessageOf({ subject: 'Luca Berti sent you 48.00 €' });

    expect(moneyFactOf({ message, isDue: false })).toEqual({
      big: '+48.00 €',
      small: 'From Luca Berti',
      step: null,
    });
  });

  it('writes a delivered parcel without a day', () => {
    const message = mailMessageOf({ subject: 'Your parcel was delivered' });

    expect(parcelFactOf({ message, now: MAIL_NOW })).toEqual({
      big: 'Delivered',
      small: 'Your parcel was delivered',
      step: 4,
    });
  });

  it('does not call a parcel that will be delivered tomorrow delivered', () => {
    const message = mailMessageOf({
      subject: 'Shipped',
      text: 'It will be delivered tomorrow.',
      hoursAgo: 0,
    });

    expect(parcelFactOf({ message, now: MAIL_NOW })).toMatchObject({
      big: 'Arrives tomorrow',
      step: 2,
    });
  });

  it('gives no parcel fact when nothing sure is found', () => {
    const message = mailMessageOf({ subject: 'About your delivery' });

    expect(parcelFactOf({ message, now: MAIL_NOW })).toBeNull();
  });
});

describe('punycodeLabelOf', () => {
  it('decodes a label and leaves a broken one as it is', () => {
    expect(punycodeLabelOf({ label: 'xn--mnchen-3ya' })).toBe('münchen');
    expect(punycodeLabelOf({ label: 'xn--!!' })).toBe('xn--!!');
    expect(punycodeLabelOf({ label: 'northwind' })).toBe('northwind');
  });
});
