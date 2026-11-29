import { useAutoBoardWatch } from '../../features/auto/hooks/useAutoBoardWatch';
import { useAttentionTargets } from '../../features/session/hooks/useAttentionTargets';
import { useMeetingsSweep } from '../../features/meetings/hooks/useMeetingsSweep';
import { useReminderBanners } from '../../features/calendar/reminders/hooks/useReminderBanners';
import { useReminderTriggers } from '../../features/calendar/reminders/hooks/useReminderTriggers';
import { useNeedsYouAnnouncement } from '../hooks/useNeedsYouAnnouncement';

export const NeedsYouAnnouncementBridge = () => {
  useNeedsYouAnnouncement();
  useReminderTriggers({});
  useReminderBanners({});
  useMeetingsSweep();
  useAutoBoardWatch();
  useAttentionTargets();
  return null;
};
