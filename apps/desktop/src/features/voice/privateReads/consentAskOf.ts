import type { ProviderId } from '@goodboy/types';
import type { ReadConsent } from './readConsentOf';

type Params = {
  readonly consent: ReadConsent | null;
  readonly readers: ReadonlyArray<ProviderId>;
};

export type ConsentAsk =
  | { readonly kind: 'none' }
  | { readonly kind: 'switch' }
  | { readonly kind: 'providers'; readonly providers: ReadonlyArray<ProviderId> }
  | { readonly kind: 'refused' };

export const consentAskOf = ({ consent, readers }: Params): ConsentAsk => {
  if (consent === null) {
    return { kind: 'switch' };
  }
  const { allowed, refused } = consent;
  const unasked = readers.filter((id) => !allowed.includes(id) && !refused.includes(id));
  if (unasked.length > 0) {
    return { kind: 'providers', providers: unasked };
  }
  const isAllRefused = readers.length > 0 && !readers.some((id) => allowed.includes(id));
  return isAllRefused ? { kind: 'refused' } : { kind: 'none' };
};
