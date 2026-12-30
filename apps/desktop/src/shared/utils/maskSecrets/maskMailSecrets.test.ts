import { describe, expect, it } from 'vitest';
import { maskMailSecrets } from './maskMailSecrets';

const mask = (text: string) => maskMailSecrets({ text });

describe('maskMailSecrets', () => {
  it.each([
    'Your verification code is 914220.',
    'Il tuo codice di verifica: 914 220',
    'Codice OTP 914-220, scade tra 10 minuti',
    'Use 4021 as your PIN.',
    'Your code:\n\n    91422033\n',
  ])('covers the one-time code in %s', (text) => {
    expect(mask(text)).toContain('[code]');
    expect(mask(text)).not.toMatch(/914|4021/);
  });

  it.each([
    ['Your code is AB12-CD34.', 'AB12-CD34'],
    ['confirmation code: R4T-9PQ', 'R4T-9PQ'],
    ['Your code: 4 8 2 9 1 3', '4 8 2 9 1 3'],
    ['password: something', 'something'],
    ['Passwort: geheim', 'geheim'],
    ['La password è Xy7#kq2m', 'Xy7#kq2m'],
    ['Ihr Code 482913', '482913'],
    ['Tu código 482913', '482913'],
    ['Your verification code is _482913_', '482913'],
    ['Your code is __AB12-CD34__.', 'AB12-CD34'],
  ])('covers %s', (text, secret) => {
    expect(mask(text)).not.toContain(secret);
  });

  it('keeps a number that is a part of a name', () => {
    const text = 'The verification code reads build_482913 and 482913_old.';

    expect(mask(text)).toBe(text);
  });

  it.each([
    'The export fails with error code 500 on 2 invoices.',
    'Il codice fiscale non entra: servono 340 euro entro il 2027.',
    'Invoice 4021 from Cascadia is due.',
    'The code for HBL-412 is merged.',
    'The password is wrong again.',
  ])('keeps the plain number in %s', (text) => {
    expect(mask(text)).toBe(text);
  });

  it('covers keys and tokens', () => {
    const token = `ghp_${'a1B2c3D4'.repeat(4)}`;
    const key = '-----BEGIN RSA PRIVATE KEY-----\nMIIEfakefakefake\n-----END RSA PRIVATE KEY-----';

    const masked = mask(`use ${token} and ${key} thanks`);

    expect(masked).toBe('use [secret] and [secret] thanks');
  });

  it.each([6, 32])('covers an installation token whose number has %i signs', (length) => {
    const signed = `eyJ${'hbGc1'.repeat(6)}.eyJ${'pc3M2'.repeat(6)}.${'s-_9X'.repeat(9)}`;

    expect(mask(`use ghs_${'1'.repeat(length)}_${signed}, thanks`)).toBe('use [secret], thanks');
  });

  it('covers a key block of any length, closed or not', () => {
    const body = 'MIIEfake'.repeat(1_200);

    expect(mask(`-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY----- thanks`)).toBe(
      '[secret] thanks',
    );
    expect(mask(`-----BEGIN PRIVATE KEY-----\n${body}`)).toBe('[secret]');
  });

  it.each(['Your verification code: ABCDE1', 'Codice di accesso: WXYZ-ABCD'])(
    'covers the code of letters in %s',
    (text) => {
      expect(mask(text)).toContain('[code]');
    },
  );

  it('keeps a coupon', () => {
    expect(mask('Use code SAVE20 at checkout.')).toBe('Use code SAVE20 at checkout.');
  });

  it.each([
    [
      'Reset it at https://app.northwind.example/password/reset?u=4 today.',
      'Reset it at https://app.northwind.example/[link] today.',
    ],
    [
      'Magic link: https://acme.example/e/abc (works once)',
      'Magic link: https://acme.example/[link] (works once)',
    ],
    ['open app.harborline.example/sign-in/abc.', 'open app.harborline.example/[link].'],
    [
      'see https://cascadia.example/files/9f8a7b6c5d4e3f2a1b0c9d8e7f6a?page=2',
      'see https://cascadia.example/files/[token]?page=2',
    ],
    ['see https://robin:hunter2@acme.example/docs', 'see https://acme.example/docs'],
  ])('keeps the host and covers %s', (text, expected) => {
    expect(mask(text)).toBe(expected);
  });

  it('keeps an ordinary link and ordinary words', () => {
    const text = 'The doc is at https://github.com/acme/ledger-core/pull/12 for review.';

    expect(mask(text)).toBe(text);
  });

  it('cuts a huge text before it works on it', () => {
    expect(mask('word '.repeat(200_000)).length).toBeLessThanOrEqual(20_000);
  });
});
