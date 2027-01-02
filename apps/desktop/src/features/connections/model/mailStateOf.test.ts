import { describe, expect, it } from 'vitest';
import {
  brandId,
  MAIL_FAILURE_KINDS,
  type MailAccountId,
  type MailFailureKind,
} from '@goodboy/types';
import { mailStateOf } from './mailStateOf';

const wordOf = ({ kind }: { readonly kind: MailFailureKind }): string =>
  mailStateOf({
    failure: { accountId: brandId<MailAccountId>({ value: 'box-work' }), kind, message: '' },
  }).word;

describe('mailStateOf', () => {
  it('reads Connected with no failure', () => {
    expect(mailStateOf({ failure: null })).toMatchObject({ word: 'Connected', tone: null });
  });

  it('keeps Connected for a failure that is tried again by itself', () => {
    expect(MAIL_FAILURE_KINDS.filter((kind) => wordOf({ kind }) === 'Connected')).toEqual([
      'network',
      'timeout',
      'mac_mail',
      'mac_busy',
      'mac_loading',
      'failed',
    ]);
  });

  it('asks for a new password only when the server refused it', () => {
    expect(MAIL_FAILURE_KINDS.filter((kind) => wordOf({ kind }) === 'Password refused')).toEqual([
      'sign_in_refused',
    ]);
  });
});
