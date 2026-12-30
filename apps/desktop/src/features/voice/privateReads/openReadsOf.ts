import type { AppStore } from '../../../store/store';
import { CONSENT_READS } from './consentReads';
import type { PrivateReadId } from './privateReadTypes';
import { readConsentOf } from './readConsentOf';

type Params = {
  readonly state: Pick<AppStore, 'settings'>;
};

export const openReadsOf = ({ state }: Params): ReadonlySet<PrivateReadId> =>
  new Set(
    CONSENT_READS.filter(
      ({ consent }) => readConsentOf({ raw: state.settings[consent.settingKey] }) !== null,
    ).map(({ id }) => id),
  );
