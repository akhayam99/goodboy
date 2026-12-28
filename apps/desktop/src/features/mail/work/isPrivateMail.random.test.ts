// @vitest-environment node
import type { MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { hostEventOf } from '../rules/hostEventOf';
import { isAutomaticMail } from '../rules/testing/before/isAutomaticMail';
import { isSecretMail } from '../rules/testing/before/isSecretMail';
import { mailMessageOf } from '../view/testing/mailMessageOf';
import { isPrivateMail } from './isPrivateMail';

const ROUNDS = Number(process.env['MAIL_ROUNDS'] ?? 6000);
const PARTS = [
  'verify your account',
  'verify your developer account',
  'verify your identity',
  'confirm your email address',
  'verifica la tua identità',
  'bestätigen Sie Ihre Identität',
  'by January 3',
  'by Jan 3',
  'within 30 days',
  'entro il 12 gennaio',
  'deadline is January 3',
  'your code is 482913',
  'your welcome code',
  'tuo codice',
  'code',
  'use code BF2026XX',
  'WINTER20',
  'WLC10XK',
  '482913',
  'ABC123',
  '20% off',
  'checkout',
  'sconto',
  'promo code',
  'password',
  'reset your password',
  'sign in',
  'click here to sign in',
  'link to sign in',
  'link expires',
  'one-time',
  'confirm',
  'order',
  'PIN',
  'use',
  'is',
  ':',
  '\n',
  '\u200b',
  'https://a.example/login?token=9f8a7b6c',
  'https://a.example/signin/console',
  'https://signin.a.example/ap/signin?openid.handle=dev_2x9',
  'https://a.example/x/Magic9',
  'https://a.example/the-magic-of',
  'https://a.example/invite/abc',
  'https://a.example/id/77ab21',
  'https://a.example/f/a/Resetq9xOtpK7vLm2Zp0Tr4',
  'https://a.example/unsubscribe/token123456',
];
const SENDERS = ['no-reply@acme.example', 'shop@acme.example', 'nora@northwind.example'];
const LIST = { 'list-unsubscribe': '<https://acme.example/u>' };

type Params = { readonly message: MailMessage };

const wasPrivate = ({ message }: Params): boolean =>
  hostEventOf({ mail: message }) === null &&
  isSecretMail({ mail: message, isAutomatic: isAutomaticMail({ mail: message }) });

describe('the mails no agent reads, over a random mix', () => {
  it('refuses the same mails as the rules before it', () => {
    let seed = 7;
    const next = (limit: number): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return Math.floor((seed / 2_147_483_648) * limit);
    };
    const wordsOf = (count: number): string =>
      Array.from({ length: count }, () => PARTS[next(PARTS.length)]).join(' ');
    let refused = 0;
    const moved: Array<string> = [];
    for (let round = 0; round < ROUNDS; round += 1) {
      const message = mailMessageOf({
        subject: wordsOf(1 + next(3)),
        text: wordsOf(1 + next(9)),
        from: SENDERS[next(SENDERS.length)] ?? '',
        headers: next(2) === 0 ? LIST : {},
      });
      const was = wasPrivate({ message });
      refused += was ? 1 : 0;
      if (was !== isPrivateMail({ message })) {
        moved.push(`${was ? 'lost' : 'added'}: ${message.subject} | ${message.text}`);
      }
    }
    expect(moved.slice(0, 5)).toEqual([]);
    expect(refused).toBeGreaterThan(ROUNDS / 2);
  }, 120_000);
});
