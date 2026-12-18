import { sendNotification } from '@tauri-apps/plugin-notification';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { isBannerAllowed } from '../../notifications/away/isBannerAllowed';
import type { BannerOutcome } from '../../notifications/away/showAwayBanner';

type Params = {
  readonly line: string;
};

export const showWatchBanner = async ({ line }: Params): Promise<BannerOutcome> => {
  if (!isTauriRuntime()) {
    return 'denied';
  }
  if (!(await isBannerAllowed())) {
    return 'denied';
  }
  sendNotification({ title: 'Goodboy', body: line });
  return 'shown';
};
