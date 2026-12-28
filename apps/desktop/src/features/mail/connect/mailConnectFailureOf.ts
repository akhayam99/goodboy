import type { MailConnectFailure } from '../../../store/slices/mail/state';
import type { MailConnectOutcome } from '../../../store/slices/mail/types';
import type { MailboxKind } from './mailboxKind';
import { MAILBOXES } from './mailboxes';

type Refused = Extract<MailConnectOutcome, { readonly isOk: false }>;

type Params = {
  readonly outcome: Refused;
  readonly mailbox: MailboxKind;
  readonly host: string;
  readonly isWork: boolean;
};

export const mailConnectFailureOf = ({
  outcome,
  mailbox,
  host,
  isWork,
}: Params): MailConnectFailure => {
  const isOther = mailbox === 'other';
  const place = isOther ? host : MAILBOXES[mailbox].owner;
  const onPassword = { step: 'password', canRetry: true, isMacWay: false } as const;
  const onAddress = { step: 'address', canRetry: false, isMacWay: false } as const;
  const onServer = {
    step: isOther ? 'server' : 'password',
    canRetry: !isOther,
    isMacWay: false,
  } as const;
  const unreached: MailConnectFailure = {
    ...onServer,
    title: `Couldn't reach ${place}`,
    help: isOther
      ? 'Check the name, the port and your connection.'
      : 'Check your connection, then retry.',
  };
  const failures: Readonly<Partial<Record<Refused['kind'], MailConnectFailure>>> = {
    sign_in_refused: {
      ...onPassword,
      title: `${place} refused this password`,
      help: isOther
        ? 'It may want an app password. Check the address too.'
        : 'Paste the app password, not your normal one. Check the address too.',
      canRetry: false,
      isMacWay: isOther || isWork,
    },
    imap_off: {
      ...onPassword,
      title: 'IMAP is off for this mailbox',
      help: 'Turn it on in your mail settings, then retry.',
    },
    org_refused: {
      ...onAddress,
      title: "Your organization doesn't allow this",
      help: 'Only its administrator can change that.',
      isMacWay: true,
    },
    network: unreached,
    timeout: unreached,
    host_refused: {
      ...onServer,
      title: `${place} can't be used safely with a password`,
      help: "The password wasn't sent.",
      isMacWay: isOther,
    },
    already_connected: {
      ...onAddress,
      title: 'This mailbox is already connected',
      help: 'Type another address.',
    },
    not_saved: { ...onPassword, title: "Couldn't save the mailbox", help: outcome.message },
  };
  if (isOther && outcome.kind === 'refused') {
    return {
      ...onServer,
      title: "This isn't the name of a server",
      help: 'Type only the name, like imap.company.com.',
    };
  }
  return (
    failures[outcome.kind] ?? {
      ...onPassword,
      title: "Couldn't connect the mailbox",
      help: 'Nothing was saved.',
    }
  );
};
