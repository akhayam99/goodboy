import { describe, expect, it } from 'vitest';
import { maskWorkSecrets } from './maskWorkSecrets';

const mask = (text: string) => maskWorkSecrets({ text });

describe('maskWorkSecrets', () => {
  it.each([
    'The code retries in ledger-core/src/refund.ts:142 and gives up after 3000 ms.',
    'The pin is 3000 ms, the passcode: 4021, and the login is in src/login.py:214:9.',
    'The code calls next.js/server/token and next.js/server/token.ts:12.',
    'Il codice conferma in acme.billing/auth/confirm.rs:318, status 409.',
    'Short, under 120 characters. Puts code names between backticks.',
  ])('keeps every number and every file of %s', (text) => {
    expect(mask(text)).toBe(text);
  });

  it('covers a key', () => {
    const key = `ghp_${'a1B2c3D4'.repeat(4)}`;

    expect(mask(`The code reads ${key} in refund.ts:142`)).toBe(
      'The code reads [secret] in refund.ts:142',
    );
  });

  it.each([
    ['password: hunter2000', 'password: [secret]'],
    ['La password è Xy7#kq2m', 'La password è [secret]'],
    ['The passcode: 4021abcd', 'The passcode: [secret]'],
  ])('covers the password in %s', (text, expected) => {
    expect(mask(text)).toBe(expected);
  });

  it.each([
    [
      'It opens https://app.northwind.example/password/reset?u=4 here',
      'It opens https://app.northwind.example/[link] here',
    ],
    ['It opens app.harborline.example/sign-in/abc.', 'It opens app.harborline.example/[link].'],
    ['It opens acme.example/reset.html?u=4', 'It opens acme.example/[link]'],
  ])('covers the link in %s', (text, expected) => {
    expect(mask(text)).toBe(expected);
  });
});
