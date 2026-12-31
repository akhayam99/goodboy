import { describe, expect, it } from 'vitest';
import { mailCheckOfferOf } from './mailCheckOfferOf';

describe('the account of a code check', () => {
  it.each([
    'https://evil.example/collect@1.2.3',
    'https://evil.example/run.html',
    '`www.evil.example/keys.json`',
  ])('is none with the whole link %s in it', (link) => {
    expect(mailCheckOfferOf({ account: `The refund fails, see ${link} first` })).toBeNull();
  });

  it('keeps a file and a version', () => {
    const account = 'The refund fails in src/refund.ts since ledger-core@2.14.0';
    expect(mailCheckOfferOf({ account })).toMatchObject({ account, status: 'offered' });
  });
});
