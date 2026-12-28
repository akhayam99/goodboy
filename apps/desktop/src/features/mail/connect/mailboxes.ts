import type { MailboxKind } from './mailboxKind';

export type MailboxReason = Readonly<{
  title: string;
  help: string;
  page: Readonly<{ label: string; url: string }> | null;
  isMacWay: boolean;
}>;

export type KnownMailbox = Readonly<{
  name: string;
  owner: string;
  host: string;
  placeholder: string;
  page: Readonly<{ label: string; url: string }>;
  how: ReadonlyArray<string>;
  reasons: ReadonlyArray<MailboxReason>;
}>;

export const MAILBOXES: Readonly<Record<Exclude<MailboxKind, 'other'>, KnownMailbox>> = {
  gmail: {
    name: 'Gmail',
    owner: 'Google',
    host: 'imap.gmail.com',
    placeholder: 'name@gmail.com',
    page: {
      label: 'Open Google app passwords',
      url: 'https://myaccount.google.com/apppasswords',
    },
    how: ['Type Goodboy as the name and press Create.', 'Copy the 16 letters it shows.'],
    reasons: [
      {
        title: '2-Step Verification is off',
        help: 'Turn it on, then open the page again.',
        page: { label: 'Open Google security', url: 'https://myaccount.google.com/security' },
        isMacWay: false,
      },
      {
        title: "It's a work or school account",
        help: 'Your organization decides, so ask its administrator.',
        page: null,
        isMacWay: true,
      },
      {
        title: 'It signs in with security keys only, or has Advanced Protection',
        help: 'Google makes no app password for it.',
        page: null,
        isMacWay: true,
      },
    ],
  },
  icloud: {
    name: 'iCloud',
    owner: 'Apple',
    host: 'imap.mail.me.com',
    placeholder: 'name@icloud.com',
    page: { label: 'Open Apple Account', url: 'https://account.apple.com/account/manage' },
    how: [
      'Open App-Specific Passwords, under Sign-In and Security.',
      'Generate one, with Goodboy as the name, and copy it.',
    ],
    reasons: [
      {
        title: 'Two-factor authentication is off',
        help: 'Turn it on for your Apple Account, then open the page again.',
        page: null,
        isMacWay: false,
      },
    ],
  },
  fastmail: {
    name: 'Fastmail',
    owner: 'Fastmail',
    host: 'imap.fastmail.com',
    placeholder: 'name@fastmail.com',
    page: { label: 'Open Fastmail security', url: 'https://app.fastmail.com/settings/security' },
    how: [
      'Press Manage app passwords and access.',
      'Press New app password, name it Goodboy and copy it.',
    ],
    reasons: [
      {
        title: "It's a Basic plan",
        help: 'Fastmail gives app passwords from the next plan up.',
        page: null,
        isMacWay: false,
      },
    ],
  },
  yahoo: {
    name: 'Yahoo',
    owner: 'Yahoo',
    host: 'imap.mail.yahoo.com',
    placeholder: 'name@yahoo.com',
    page: { label: 'Open Yahoo security', url: 'https://login.yahoo.com/account/security' },
    how: [
      'Under External connections, press Create app password.',
      'Type Goodboy as the name and copy the password.',
    ],
    reasons: [
      {
        title: "Yahoo doesn't offer it for this account",
        help: 'Not every account can make one.',
        page: null,
        isMacWay: true,
      },
    ],
  },
};
