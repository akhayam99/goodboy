import type { MailAccountFailure, MailAccountSource, MailFailureKind } from '@goodboy/types';
import { MAIL_MAC_COPY } from '../../connect/mailMacCopy';

type Params = {
  readonly failure: MailAccountFailure;
  readonly source: MailAccountSource;
};

const REASONS: Readonly<Partial<Record<MailFailureKind, string>>> = {
  sign_in_refused: 'The server refused the password. Disconnect it and connect it again.',
  imap_off: 'IMAP is off for this account. Turn it on in your mail settings, then retry.',
  org_refused: "Your organization doesn't allow this mailbox here.",
  host_refused: "Can't connect to this server.",
  network: 'You look offline, or the server is unreachable.',
  timeout: 'The server took too long to answer.',
  refused: 'The server refused the request.',
  mac_denied: "macOS doesn't let Goodboy Mail use Mail. Turn it on in System Settings.",
  mac_unchecked: MAIL_MAC_COPY.unchecked,
  mac_exposed: `${MAIL_MAC_COPY.exposedTitle} ${MAIL_MAC_COPY.exposedBody}`,
  mac_closed: 'Mail is closed on this Mac. Retry opens it.',
  mac_gone:
    'This account is off or gone in Mail. Turn it on there, or disconnect it in Mail accounts.',
  mac_folder:
    "The incoming mail of this account wasn't found in Mail. Check that Mail shows it, then retry.",
  mac_loading: 'Mail is still bringing in your mail. Leave it open and retry in a minute.',
};

export const mailProblemOf = ({ failure, source }: Params): string => {
  if (source === 'mac' && failure.kind === 'timeout') {
    return MAIL_MAC_COPY.slow;
  }
  return REASONS[failure.kind] ?? failure.message;
};
