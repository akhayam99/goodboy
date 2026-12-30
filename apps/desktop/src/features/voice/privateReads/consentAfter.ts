import type { ProviderId } from '@goodboy/types';
import type { ReadConsent } from './readConsentOf';

export type ConsentChange =
  | { readonly kind: 'off' }
  | { readonly kind: 'on'; readonly providers: ReadonlyArray<ProviderId> }
  | { readonly kind: 'allow'; readonly providers: ReadonlyArray<ProviderId> }
  | { readonly kind: 'refuse'; readonly providers: ReadonlyArray<ProviderId> };

type Params = {
  readonly consent: ReadConsent | null;
  readonly change: ConsentChange;
};

export const consentAfter = ({ consent, change }: Params): ReadConsent | null => {
  if (change.kind === 'off') {
    return null;
  }
  if (change.kind === 'on') {
    return { allowed: change.providers, refused: [] };
  }
  if (consent === null) {
    return null;
  }
  const { providers } = change;
  const allowed = consent.allowed.filter((id) => !providers.includes(id));
  const refused = consent.refused.filter((id) => !providers.includes(id));
  return change.kind === 'allow'
    ? { allowed: [...allowed, ...providers], refused }
    : { allowed, refused: [...refused, ...providers] };
};
