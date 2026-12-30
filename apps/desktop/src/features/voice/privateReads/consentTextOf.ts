import type { ReadConsent } from './readConsentOf';

type Params = { readonly consent: ReadConsent | null };

export const consentTextOf = ({ consent }: Params): string =>
  JSON.stringify(consent === null ? { isOn: false } : { isOn: true, ...consent });
