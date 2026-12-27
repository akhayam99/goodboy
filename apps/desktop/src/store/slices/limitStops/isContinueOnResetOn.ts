import { getSetting } from '@goodboy/db';
import { SETTING_LIMIT_CONTINUE_ON_RESET } from '../../../features/settings/settings';
import { SWITCH_SETTING } from '../../../features/settings/switchSetting';
import { tauriDatabase } from '../../../shared/lib/db';

export const isContinueOnResetOn = async (): Promise<boolean> => {
  const saved = await getSetting(tauriDatabase, SETTING_LIMIT_CONTINUE_ON_RESET);
  return saved === SWITCH_SETTING.encode({ value: true });
};
