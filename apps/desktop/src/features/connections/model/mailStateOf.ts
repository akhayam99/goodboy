import type { MailAccountFailure } from '@goodboy/types';
import { isMailTriedSoon } from '../../mail/isMailTriedSoon';
import type { ConnectionState } from './connectionState';
import { connectedStateOf } from './connectedStateOf';

type Params = {
  readonly failure: MailAccountFailure | null;
};

export const mailStateOf = ({ failure }: Params): ConnectionState => {
  const connected = connectedStateOf();
  if (failure === null || isMailTriedSoon({ failure })) {
    return connected;
  }
  return failure.kind === 'sign_in_refused'
    ? { ...connected, word: 'Password refused', tone: 'danger', repair: 'renew' }
    : { ...connected, word: "Can't read it", tone: 'warning' };
};
