import type { MailCodeCheck } from './mailChatTypes';
import { hasForeignLink } from './hasForeignLink';
import { mailFactLineOf } from './mailFactLineOf';

type Params = { readonly account: unknown };

const MAX_ACCOUNT = 500;

export const mailCheckOfferOf = ({ account }: Params): MailCodeCheck | null => {
  if (typeof account !== 'string') {
    return null;
  }
  const told = mailFactLineOf({ text: account, max: MAX_ACCOUNT });
  if (told === '' || hasForeignLink({ text: told, allowed: '' })) {
    return null;
  }
  return { account: told, status: 'offered', runId: null, found: null, readBy: null, error: null };
};
