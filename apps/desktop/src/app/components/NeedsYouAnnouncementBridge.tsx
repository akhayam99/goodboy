import { useAutoBoardWatch } from '../../features/auto/hooks/useAutoBoardWatch';
import { useBrowserAskWatch } from '../../features/browser/hooks/useBrowserAskWatch';
import { useEndedPopups } from '../../features/browser/hooks/useEndedPopups';
import { useAttentionTargets } from '../../features/session/hooks/useAttentionTargets';
import { useStudioTargets } from '../../features/workspace/hooks/useStudioTargets';
import { useReminderBanners } from '../../features/calendar/reminders/hooks/useReminderBanners';
import { useReminderTriggers } from '../../features/calendar/reminders/hooks/useReminderTriggers';
import { useNeedsYouAnnouncement } from '../hooks/useNeedsYouAnnouncement';

export const NeedsYouAnnouncementBridge = () => {
  useNeedsYouAnnouncement();
  useReminderTriggers({});
  useReminderBanners({});
  useAutoBoardWatch();
  useAttentionTargets();
  useStudioTargets();
  useBrowserAskWatch();
  useEndedPopups();
  return null;
};
