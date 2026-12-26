import type { MailConnectOutcome } from '../../../store/slices/mail/types';

type Refused = Extract<MailConnectOutcome, { readonly isOk: false }>;

type Params = { readonly outcome: Refused };

const UNREACHED = "Couldn't reach the server. Check the server name and your connection.";

const SENTENCES: Readonly<Partial<Record<Refused['kind'], string>>> = {
  sign_in_refused:
    'The server refused the sign in. Use an app password, not your account password.',
  host_refused: "Can't connect to that server.",
  network: UNREACHED,
  timeout: UNREACHED,
};

export const mailConnectErrorOf = ({ outcome }: Params): string =>
  SENTENCES[outcome.kind] ?? outcome.message;
