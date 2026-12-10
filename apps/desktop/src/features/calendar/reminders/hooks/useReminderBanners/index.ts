import { useContext, useEffect, useRef } from 'react';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useAppStore } from '../../../../../store';
import { ToastContext } from '../../../../../shared/components/Toast/toastContext';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useAwayAlertsStore } from '../../../../notifications/away/awayAlertsStore';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { isMainWindow } from '../../../../workspace/window';
import { reminderBannersOf } from '../../reminderBannersOf';
import { showReminderBanner } from '../../showReminderBanner';

type Params = Record<never, never>;

const BANNER_CLOCK_MS = 30_000;

export const useReminderBanners = ({}: Params): void => {
  const showCalendarNotice = useContext(ToastContext)?.showCalendarNotice;
  const entries = useAppStore((state) => state.captureEntries);
  const tick = useNow(BANNER_CLOCK_MS);
  const quiet = useCallQuietStore((state) => state.quiet);
  const launchedAt = useRef(Date.now());
  const seenKeys = useRef(new Set<string>());

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    const now = Date.now();
    const banners = reminderBannersOf({
      entries,
      now,
      launchedAt: launchedAt.current,
      seenKeys: seenKeys.current,
      isHeld: quiet !== null && now < quiet.until,
    });
    for (const banner of banners) {
      for (const key of banner.keys) {
        seenKeys.current.add(key);
      }
      if (showCalendarNotice !== undefined && document.hasFocus()) {
        showCalendarNotice({
          key: `reminder:${banner.keys.join('+')}`,
          at: now,
          title: banner.title,
          message: banner.body,
          onDismiss: () => undefined,
        });
        continue;
      }
      if (useAwayAlertsStore.getState().bannerChoice === 'off') {
        continue;
      }
      showReminderBanner({ banner }).catch((error: unknown) => {
        void useAppStore.getState().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't show a reminder banner",
          error,
          coalesceKey: 'reminder-banners',
        });
      });
    }
  }, [entries, tick, quiet, showCalendarNotice]);
};
