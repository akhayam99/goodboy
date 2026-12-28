import { describe, expect, it } from 'vitest';
import { brandId, type MailAccount, type MailAccountId } from '@goodboy/types';
import { mailConnectDraftOf } from './mailConnectDraftOf';

const MAC: MailAccount = {
  id: brandId<MailAccountId>({ value: 'box-mac' }),
  address: 'robin@harborline.example',
  host: '',
  port: 0,
  source: 'mac',
  macId: 'mail-account-1',
  createdAt: 10,
};

describe('the guide of a mailbox that is connected already', () => {
  it.each([
    ['imap.gmail.com', 'gmail', 'make', ''],
    ['imap.fastmail.com', 'fastmail', 'make', ''],
    ['', 'other', 'server', 'imap.harborline.example'],
    ['mail.harborline.example', 'other', 'server', 'mail.harborline.example'],
  ])('knows from the server "%s" that it is %s', (host, mailbox, step, proposed) => {
    expect(mailConnectDraftOf({ account: { ...MAC, host } })).toMatchObject({
      address: MAC.address,
      mailbox,
      step,
      host: proposed,
      port: '993',
    });
  });

  it('knows iCloud behind any of its servers', () => {
    const account = { ...MAC, address: 'robin@icloud.com', host: 'p12-imap.mail.me.com' };

    expect(mailConnectDraftOf({ account })).toMatchObject({ mailbox: 'icloud', step: 'make' });
  });

  it('keeps the port of a mailbox read directly', () => {
    const account: MailAccount = {
      ...MAC,
      source: 'imap',
      host: 'mail.harborline.example',
      port: 1993,
    };

    expect(mailConnectDraftOf({ account })).toMatchObject({ port: '1993' });
  });

  it.each([
    ['robin@hotmail.it', ''],
    ['robin@harborline.example', 'outlook.office365.com'],
    ['robin@harborline.example', 'p12-imap.mail.me.com'],
  ])('offers nothing where no app password works: %s on "%s"', (address, host) => {
    expect(mailConnectDraftOf({ account: { ...MAC, address, host } })).toBeNull();
  });
});
