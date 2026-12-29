import { describe, expect, it } from 'vitest';
import { mailAddressOf } from './mailAddressOf';

describe('what an address says about its mailbox', () => {
  it.each([
    ['robin@gmail.com', 'other', 'gmail'],
    ['Robin@GoogleMail.com ', 'icloud', 'gmail'],
    ['robin@me.com', 'gmail', 'icloud'],
    ['robin@fastmail.fm', 'other', 'fastmail'],
    ['robin@yahoo.co.uk', 'gmail', 'yahoo'],
    ['robin@yahoo.co.jp', 'other', 'other'],
    ['robin@harborline.example', 'fastmail', 'fastmail'],
  ] as const)('reads %s picked as %s', (address, picked, mailbox) => {
    expect(mailAddressOf({ address, picked })).toMatchObject({
      kind: 'ready',
      mailbox,
      isWork: false,
    });
  });

  it('knows a work account of Google from its own domain', () => {
    expect(mailAddressOf({ address: 'robin@harborline.example', picked: 'gmail' })).toEqual({
      kind: 'ready',
      mailbox: 'gmail',
      domain: 'harborline.example',
      isWork: true,
    });
  });

  it('stops Microsoft, and a foreign address for iCloud', () => {
    expect(mailAddressOf({ address: 'robin@hotmail.it', picked: 'other' }).kind).toBe('microsoft');
    expect(mailAddressOf({ address: 'robin@acme.example', picked: 'icloud' }).kind).toBe(
      'notIcloud',
    );
  });

  it.each(['', 'robin', 'robin@', '@gmail.com', 'robin@gmail', 'a b@gmail.com', 'a@b@gmail.com'])(
    'waits for the rest of "%s"',
    (address) => {
      expect(mailAddressOf({ address, picked: 'gmail' }).kind).toBe('unfinished');
    },
  );
});
