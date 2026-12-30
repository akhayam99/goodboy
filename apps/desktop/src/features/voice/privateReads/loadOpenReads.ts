import type { AppStore } from '../../../store/store';
import { CONSENT_READS } from './consentReads';
import type { PrivateReadId } from './privateReadTypes';
import { readConsentOf } from './readConsentOf';

type Params = Pick<AppStore, 'loadSetting'>;

export const loadOpenReads = async ({
  loadSetting,
}: Params): Promise<ReadonlySet<PrivateReadId>> => {
  const reads = await Promise.all(
    CONSENT_READS.map(async ({ id, consent }) => {
      try {
        const raw = await loadSetting(consent.settingKey);
        return readConsentOf({ raw }) === null ? [] : [id];
      } catch {
        return [id];
      }
    }),
  );
  return new Set(reads.flat());
};
