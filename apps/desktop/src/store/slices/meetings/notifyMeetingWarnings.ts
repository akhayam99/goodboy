import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import {
  freshWarningsOf,
  retentionNoticeOf,
  SETTING_MEETINGS_RETENTION_WARNED,
  settledKeysOf,
  warnedKeysOf,
  warnedValueOf,
  warningKeyOf,
} from '../../../features/meetings/retentionWarningsOf';
import type { SliceDeps } from '../../slice-types';

export const notifyMeetingWarnings = ({ get }: SliceDeps) => {
  return async (): Promise<void> => {
    if (get().settings[SETTING_MEETINGS_RETENTION_WARNED] === undefined) {
      await get().loadSetting(SETTING_MEETINGS_RETENTION_WARNED);
    }
    const warnings = get().meetingsWarnings;
    const warned = warnedKeysOf({ value: get().settings[SETTING_MEETINGS_RETENTION_WARNED] });
    const fresh = freshWarningsOf({ warnings, warned });
    const settled = settledKeysOf({ warnings, warned });
    if (settled.length > 0) {
      await get().resolveNotifications(settled);
    }
    const list = get().meetingsList ?? [];
    for (const warning of fresh) {
      const meeting = list.find((state) => state.meeting.id === warning.meetingId)?.meeting;
      if (meeting === undefined) {
        continue;
      }
      const notice = retentionNoticeOf({
        meetingTitle: meeting.titleSnapshot,
        deletedOn: formatDayMonth({ at: warning.expiresAt }),
      });
      await get().emitNotification({
        kind: 'meeting-transcript-expiring',
        severity: 'warning',
        title: notice.title,
        body: notice.body,
        action: { kind: 'open-meeting', meetingId: warning.meetingId },
        coalesceKey: warningKeyOf({ warning }),
      });
    }
    if (fresh.length > 0 || settled.length > 0) {
      await get().saveSetting(
        SETTING_MEETINGS_RETENTION_WARNED,
        warnedValueOf({ keys: warnings.map((warning) => warningKeyOf({ warning })) }),
      );
    }
  };
};
