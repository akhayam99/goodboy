// @vitest-environment node
import type { MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { hostEventOf } from '../rules/hostEventOf';
import { MAIL_LOCK_CASES } from '../rules/testing/MAIL_LOCK_CASES';
import { MAIL_SAMPLES } from '../rules/testing/MAIL_SAMPLES';
import { isAutomaticMail } from '../rules/testing/before/isAutomaticMail';
import { isSecretMail } from '../rules/testing/before/isSecretMail';
import { mailMessageOf } from '../view/testing/mailMessageOf';
import { isPrivateMail } from './isPrivateMail';

type Params = { readonly message: MailMessage };

const LIST = { 'list-unsubscribe': '<https://acme.example/u>' };
const SENDERS = [
  'no-reply@acme.example',
  'hello@acme.example',
  'assistenza@acme.example',
  'promotion-it@acme.example',
  'nora@northwind.example',
];

const wasPrivate = ({ message }: Params): boolean =>
  hostEventOf({ mail: message }) === null &&
  isSecretMail({ mail: message, isAutomatic: isAutomaticMail({ mail: message }) });

const TEXTS = [
  ...MAIL_SAMPLES.map(({ subject, text }) => ({ subject, text })),
  ...[...MAIL_LOCK_CASES.held, ...MAIL_LOCK_CASES.open].map(([, subject, text]) => ({
    subject,
    text,
  })),
];

const MESSAGES = TEXTS.flatMap(({ subject, text }) =>
  SENDERS.flatMap((from) =>
    [{}, LIST].map((headers) => mailMessageOf({ from, subject, text, headers })),
  ),
);

describe('the mails no agent reads', () => {
  it('refuses every mail the rules before it refused', () => {
    const before = MESSAGES.filter((message) => wasPrivate({ message }));
    const lost = before.filter((message) => !isPrivateMail({ message }));

    expect(before.length).toBeGreaterThan(300);
    expect(lost.map(({ from, subject }) => `${from.address} ${subject}`)).toEqual([]);
  });

  it('refuses no mail the rules before it let through', () => {
    const added = MESSAGES.filter(
      (message) => isPrivateMail({ message }) && !wasPrivate({ message }),
    );

    expect(added).toEqual([]);
  });
});
