import type { MacMailOutcome } from '../../../store/slices/mail/types';
import { mailMacErrorOf } from './mailMacErrorOf';

export type MailMacPhase =
  | { readonly kind: 'idle' | 'waiting' | 'none' | 'denied' | 'exposed' | 'all-connected' }
  | { readonly kind: 'failed'; readonly message: string };

type Params = { readonly outcome: MacMailOutcome };

export const mailMacPhaseOf = ({ outcome }: Params): MailMacPhase => {
  if (outcome.kind === 'none') {
    return { kind: 'none' };
  }
  if (outcome.kind === 'connected') {
    return { kind: outcome.count === 0 ? 'all-connected' : 'idle' };
  }
  if (outcome.kind === 'dropped') {
    return { kind: 'idle' };
  }
  if (outcome.reason === 'mac_denied') {
    return { kind: 'denied' };
  }
  if (outcome.reason === 'mac_exposed') {
    return { kind: 'exposed' };
  }
  return { kind: 'failed', message: mailMacErrorOf({ outcome }) };
};
