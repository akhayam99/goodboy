// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { mailMessageOf } from '../view/testing/mailMessageOf';
import { mailOpenedLockOf } from '../view/mailOpenedLockOf';
import { mailLockOf } from './mailLockOf';
import { mailOf } from './testing/mailOf';

const BUTTON = 'https://c.apps.acme.example/ls/click?upn=u001.Ab3dE9xYz7QwErTy12';
const HOST =
  'https://signin.acme.example/ap/signin?openid.handle=dev_2x&openid.return_to=https%3A%2F%2Facme.example%2Fid';
const LIST = { 'list-unsubscribe': '<https://x.example/u>' };
const PLAIN = 'This is a reminder to verify your identity by January 3. You can still publish.';
const NOTICE = mailMessageOf({
  from: 'no-reply-dev@apps.acme.example',
  name: 'Acme Store Team',
  subject: '[Action Required by January 3] Verify your developer account',
  text: PLAIN,
  hasFormatted: true,
});

describe('a notice to verify an account by a date, once opened', () => {
  it.each([
    ['a button', `Verify your identity by January 3.\n\nVerify now (${BUTTON})`],
    [
      'words about signing in',
      `Verify your identity by January 3.\n\nSign in to your console and open Account details.\n\nVerify now (${BUTTON})`,
    ],
    [
      'a button to a sign-in page',
      'Verify your identity by January 3.\n\nVerify now (https://apps.acme.example/signin/console)',
    ],
    ['a button to a sign-in host', `Verify your identity.\n\nStart verification (${HOST})`],
    [
      'an address to confirm too',
      `Verify your account by January 3.\n\nWe will also ask you to confirm your email address.\n\nVerify now (${BUTTON})`,
    ],
    ['the date in the subject alone', `Verify your identity to keep your apps (${BUTTON})`],
    ['a short month', `Verify your identity by Jan 3.\n\nVerify now (${BUTTON})`],
    [
      'a press to sign in',
      `Verify your identity by January 3. Click here to sign in and start (${HOST})`,
    ],
    [
      'more languages',
      `Verify your identity. Your deadline is January 3, 2027.\nVerify now (${BUTTON})\n\nVerifica la tua identità entro il 3 gennaio 2027 (${BUTTON})\n\nBestätigen Sie Ihre Identität bis zum 3. Januar 2027 (${BUTTON})\n\nVérifiez votre identité avant le 3 janvier 2027 (${BUTTON})\n\nVerifica tu identidad antes del 3 de enero de 2027 (${BUTTON})`,
    ],
  ])('stays open and away from agents with %s', (_, formatted) => {
    expect(mailOpenedLockOf({ message: NOTICE, texts: [PLAIN, formatted] })).toBe('possible');
  });

  it.each([
    ['Verify your account within 30 days', ''],
    ['Verifica il tuo account sviluppatore', 'Hai tempo entro il 12 gennaio.'],
    ['Bestätigen Sie Ihr Konto', 'Die Frist endet am 12. Januar.'],
    ['Vérifiez votre compte', 'Date limite : 12 janvier 2027'],
    ['Verifica tu cuenta', 'Tienes hasta el 12 de enero.'],
  ])('reads the deadline of "%s"', (subject, text) => {
    const mail = mailOf({
      from: 'no-reply@acme.example',
      subject,
      text: `${text}\nLog in: ${HOST}`,
    });
    expect(mailLockOf({ mail })).toBe('possible');
  });

  it.each([
    [
      'a sign-in token',
      'Verify your account by January 3: https://acme.example/login?token=9f8a7b',
    ],
    ['a magic link', 'Verify your account by January 3: https://acme.example/magic/9f8a7b6c'],
    ['a new password', `Verify your account by January 3. Reset your password: ${BUTTON}`],
    ['a reset link', 'Verify your account by January 3: https://acme.example/reset/9f8a7b6c'],
    ['a code', 'Verify your account by January 3. Your verification code is 482913.'],
    ['no date', `Verify your account: ${BUTTON}`],
    ['an activation of a few days', `Confirm your account within 7 days: ${BUTTON}`],
    ['only an address to confirm', `Confirm your email address by January 3: ${BUTTON}`],
  ])('stays closed with %s', (_, text) => {
    const mail = mailOf({ from: 'no-reply@acme.example', subject: 'Your account', text });
    expect(mailLockOf({ mail })).toBe('certain');
  });
});

describe('a code in a mail of a shop', () => {
  it.each([
    ['Your welcome code', 'Use WELCOME10 at checkout for 10% off.'],
    ['Your exclusive code is here: 20% off', 'Use WINTER20 at checkout'],
    ['Black Friday', 'Use code BF2026XX at checkout for 30% off.'],
    ['10% off your first order', 'Use code WLC10XK at checkout for 10% off.'],
    ['Il tuo codice', 'Usa SALDI20 nel carrello per uno sconto del 20%.'],
  ])('only might be a secret: %s / %s', (subject, text) => {
    const mail = mailOf({ from: 'shop@northwind.example', subject, text, headers: LIST });
    expect(mailLockOf({ mail })).toBe('possible');
  });

  it.each([
    ['Your sign-in code', 'Use WLC10XK. And 10% off your next order.'],
    ['Your welcome code', 'Your verification code is WLC10XK. 10% off everything.'],
    ['Your Acme code', '482913 is your code. 10% off everything.'],
    ['Your activation code', 'Use WLC10XK for 10% off.'],
    ['Your account code', 'Use WLC10XK. Shop the sale.'],
    ['Your welcome code', 'Use WLC10XK to come in.'],
    ['Your code', 'WLC10XK\n\nShop the sale.'],
    ['Your code', 'Enter WLC10XK to go on. Everything is 20% off today.'],
  ])('stays closed: %s / %s', (subject, text) => {
    const mail = mailOf({ from: 'shop@northwind.example', subject, text, headers: LIST });
    expect(mailLockOf({ mail })).toBe('certain');
  });
});
