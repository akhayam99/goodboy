import {
  retentionDaysOf,
  SETTING_MEETINGS_RETENTION_DAYS,
} from '../../../features/meetings/retentionDaysOf';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
};

export const readRetentionDays = async ({ get }: Params): Promise<number> => {
  if (get().settings[SETTING_MEETINGS_RETENTION_DAYS] === undefined) {
    await get().loadSetting(SETTING_MEETINGS_RETENTION_DAYS);
  }
  return retentionDaysOf({ value: get().settings[SETTING_MEETINGS_RETENTION_DAYS] });
};
