import type { ProviderId } from '@goodboy/types';
import { PRIVATE_READS } from './PRIVATE_READS';
import type { PrivateReadId } from './privateReadTypes';
import { readConsentOf } from './readConsentOf';

type Params = {
  readonly read: PrivateReadId;
  readonly loadSetting: (key: string) => Promise<string | null>;
};

export const refusedReadersOf = async ({
  read,
  loadSetting,
}: Params): Promise<ReadonlyArray<ProviderId>> => {
  const { consent } = PRIVATE_READS[read];
  if (consent === null) {
    return [];
  }
  return readConsentOf({ raw: await loadSetting(consent.settingKey) })?.refused ?? [];
};
