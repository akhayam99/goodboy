import { codeFactLineOf } from './codeFactLineOf';
import type { MailCodeCheck } from './mailChatTypes';
import { hasForeignLink } from './hasForeignLink';

type Params = { readonly account: unknown };

const MAX_ACCOUNT = 500;

export const mailCheckOfferOf = ({ account }: Params): MailCodeCheck | null => {
  if (typeof account !== 'string') {
    return null;
  }
  const told = codeFactLineOf({ text: account, max: MAX_ACCOUNT });
  if (told === '' || hasForeignLink({ text: told, allowed: '', isAboutCode: true })) {
    return null;
  }
  return { account: told, status: 'offered', runId: null, found: null, readBy: null, error: null };
};
