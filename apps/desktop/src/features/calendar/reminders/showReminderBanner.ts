import { sendNotification } from '@tauri-apps/plugin-notification';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { isBannerAllowed } from '../../notifications/away/isBannerAllowed';
import type { BannerOutcome } from '../../notifications/away/showAwayBanner';
import type { ReminderBanner } from './reminderBannersOf';

type Params = {
  readonly banner: ReminderBanner;
};

export const showReminderBanner = async ({ banner }: Params): Promise<BannerOutcome> => {
  if (!isTauriRuntime()) {
    return 'denied';
  }
  if (!(await isBannerAllowed())) {
    return 'denied';
  }
  sendNotification({ title: banner.title, body: banner.body });
  return 'shown';
};
