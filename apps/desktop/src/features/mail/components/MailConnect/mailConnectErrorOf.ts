import type { MailConnectOutcome } from '../../../../store/slices/mail/types';

type Params = { readonly outcome: Extract<MailConnectOutcome, { readonly isOk: false }> };

export const mailConnectErrorOf = ({ outcome }: Params): string => {
  switch (outcome.kind) {
    case 'sign_in_refused':
      return 'The server refused the sign in. Use an app password, not your account password.';
    case 'host_refused':
      return "Goodboy can't connect to that server.";
    case 'network':
    case 'timeout':
      return "Couldn't reach the server. Check the server name and your connection.";
    case 'keychain':
      return "Couldn't keep the password in the system password store.";
    case 'already_connected':
    case 'not_saved':
    case 'refused':
    case 'failed':
      return outcome.message;
    default: {
      const unknown: never = outcome.kind;
      return unknown;
    }
  }
};
