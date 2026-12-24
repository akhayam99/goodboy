import { useAutoBoardWatch } from '../../features/auto/hooks/useAutoBoardWatch';
import { useBrowserAskWatch } from '../../features/browser/hooks/useBrowserAskWatch';
import { useAttentionTargets } from '../../features/session/hooks/useAttentionTargets';
import { useReminderBanners } from '../../features/calendar/reminders/hooks/useReminderBanners';
import { useReminderTriggers } from '../../features/calendar/reminders/hooks/useReminderTriggers';
import { useNeedsYouAnnouncement } from '../hooks/useNeedsYouAnnouncement';

export const NeedsYouAnnouncementBridge = () => {
  useNeedsYouAnnouncement();
  useReminderTriggers({});
  useReminderBanners({});
  useAutoBoardWatch();
  useAttentionTargets();
  useBrowserAskWatch();
  return null;
};
