import { mailDomainOf } from './mailDomainOf';
import type { MailboxKind } from './mailboxKind';

type Params = {
  readonly address: string;
  readonly picked: MailboxKind;
};

export type MailAddressRead =
  | { readonly kind: 'unfinished' }
  | { readonly kind: 'microsoft' }
  | { readonly kind: 'notIcloud' }
  | {
      readonly kind: 'ready';
      readonly mailbox: MailboxKind;
      readonly domain: string;
      readonly isWork: boolean;
    };

const OWNERS: ReadonlyMap<string, MailboxKind> = new Map([
  ['gmail.com', 'gmail'],
  ['googlemail.com', 'gmail'],
  ['icloud.com', 'icloud'],
  ['me.com', 'icloud'],
  ['mac.com', 'icloud'],
  ['fastmail.com', 'fastmail'],
  ['fastmail.fm', 'fastmail'],
  ['ymail.com', 'yahoo'],
  ['rocketmail.com', 'yahoo'],
]);

const YAHOO_JAPAN = 'yahoo.co.jp';
const MICROSOFT: ReadonlySet<string> = new Set([
  'outlook.com',
  'outlook.co.uk',
  'outlook.de',
  'outlook.es',
  'outlook.fr',
  'outlook.it',
  'outlook.com.br',
  'hotmail.com',
  'hotmail.co.uk',
  'hotmail.de',
  'hotmail.es',
  'hotmail.fr',
  'hotmail.it',
  'live.com',
  'live.co.uk',
  'live.fr',
  'live.it',
  'live.nl',
  'msn.com',
]);

type DomainParams = { readonly domain: string };

const mailboxOwnerOf = ({ domain }: DomainParams): MailboxKind | null => {
  if (domain.startsWith('yahoo.') && domain !== YAHOO_JAPAN) {
    return 'yahoo';
  }
  return OWNERS.get(domain) ?? null;
};

export const mailAddressOf = ({ address, picked }: Params): MailAddressRead => {
  const domain = mailDomainOf({ address });
  if (domain === null) {
    return { kind: 'unfinished' };
  }
  if (MICROSOFT.has(domain)) {
    return { kind: 'microsoft' };
  }
  const owner = mailboxOwnerOf({ domain });
  if (owner !== null) {
    return { kind: 'ready', mailbox: owner, domain, isWork: false };
  }
  if (picked === 'icloud') {
    return { kind: 'notIcloud' };
  }
  return { kind: 'ready', mailbox: picked, domain, isWork: picked === 'gmail' };
};
