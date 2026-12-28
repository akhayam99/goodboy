import type { MailAccount } from '@goodboy/types';
import type { MailConnectDraft } from '../../../store/slices/mail/state';
import { mailAddressOf } from './mailAddressOf';
import type { MailboxKind } from './mailboxKind';
import { MAILBOXES } from './mailboxes';

type Params = { readonly account: MailAccount };

type HostParams = { readonly host: string };

const KINDS = ['gmail', 'icloud', 'fastmail', 'yahoo'] as const;
const APPLE_SERVERS = '.mail.me.com';
const MICROSOFT_SERVERS = ['.outlook.com', '.office365.com'];
const PORT = '993';

const mailboxOf = ({ host }: HostParams): MailboxKind => {
  if (host.endsWith(APPLE_SERVERS)) {
    return 'icloud';
  }
  return KINDS.find((kind) => MAILBOXES[kind].host === host) ?? 'other';
};

export const mailConnectDraftOf = ({ account }: Params): MailConnectDraft | null => {
  const host = account.host.trim().toLowerCase();
  const { address } = account;
  const picked = mailboxOf({ host });
  const read = mailAddressOf({ address, picked });
  if (read.kind !== 'ready' || MICROSOFT_SERVERS.some((server) => host.endsWith(server))) {
    return null;
  }
  const isOther = read.mailbox === 'other';
  const known = host.includes('.') ? host : `imap.${read.domain}`;
  return {
    picked,
    mailbox: read.mailbox,
    address,
    host: isOther ? known : '',
    port: isOther && account.source === 'imap' ? String(account.port) : PORT,
    step: isOther ? 'server' : 'make',
    failure: null,
  };
};
