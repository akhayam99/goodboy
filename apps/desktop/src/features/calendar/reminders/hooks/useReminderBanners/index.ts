import { useContext, useEffect, useRef } from 'react';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useAppStore } from '../../../../../store';
import { ToastContext } from '../../../../../shared/components/Toast/toastContext';
import { useNow } from '../../../../../shared/hooks/useNow';
import { useAwayAlertsStore } from '../../../../notifications/away/awayAlertsStore';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { isMainWindow } from '../../../../workspace/window';
import { dueCapturesOf } from '../../../../capture/dueCapturesOf';
import { reminderBannerKeyOf } from '../../reminderBannerKeyOf';
import { reminderBannersOf } from '../../reminderBannersOf';
import { showReminderBanner } from '../../showReminderBanner';

type Params = Record<never, never>;

const BANNER_CLOCK_MS = 30_000;

export const useReminderBanners = ({}: Params): void => {
  const toasts = useContext(ToastContext);
  const showCalendarNotice = toasts?.showCalendarNotice;
  const removeCalendarNotice = toasts?.removeCalendarNotice;
  const entries = useAppStore((state) => state.captureEntries);
  const tick = useNow(BANNER_CLOCK_MS);
  const quiet = useCallQuietStore((state) => state.quiet);
  const launchedAt = useRef(Date.now());
  const seenKeys = useRef(new Set<string>());
  const noticed = useRef(new Map<string, ReadonlyArray<string>>());

  useEffect(() => {
    if (!isMainWindow()) {
      return;
    }
    const now = Date.now();
    const dueKeys = new Set(
      dueCapturesOf({ entries, now }).map((entry) => reminderBannerKeyOf({ entry, now })),
    );
    for (const [noticeKey, entryKeys] of noticed.current) {
      if (!entryKeys.some((key) => dueKeys.has(key))) {
        removeCalendarNotice?.({ key: noticeKey });
        noticed.current.delete(noticeKey);
      }
    }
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
        const noticeKey = `reminder:${banner.keys.join('+')}`;
        noticed.current.set(noticeKey, banner.keys);
        showCalendarNotice({
          key: noticeKey,
          at: now,
          title: banner.title,
          message: banner.body,
          canShowWhole: true,
          announce: `${banner.title}: ${banner.body}`,
          onDismiss: () => noticed.current.delete(noticeKey),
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
  }, [entries, tick, quiet, showCalendarNotice, removeCalendarNotice]);
};
