import { PRIVATE_READ_IDS } from './PRIVATE_READ_IDS';
import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadConsent, PrivateReadId } from './privateReadTypes';

export type ConsentRead = {
  readonly id: PrivateReadId;
  readonly consent: PrivateReadConsent;
};

export const CONSENT_READS: ReadonlyArray<ConsentRead> = PRIVATE_READ_IDS.flatMap((id) => {
  const { consent } = PRIVATE_READS[id];
  return consent === null ? [] : [{ id, consent }];
});
