import { callNoticeMemo } from '../../meeting-recorder/callNoticeMemo';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { abandonTranscribeStart } from './abandonTranscribeStart';
import { useCallChipRecorderStore } from './callChipRecorderStore';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { useCallPresenceStore } from './callPresenceStore';
import { dropPendingStart } from './dropPendingStart';
import { isCallStillOn } from './isCallStillOn';
import { isOtherMeetingHeld } from './isOtherMeetingHeld';
import { settlePendingStart } from './settlePendingStart';
import { showChipFault } from './showChipFault';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';

type Params = {
  readonly meetingKey: string;
  readonly now: number;
};

const isStartDue = ({ meetingKey, now }: Params): boolean => {
  const { pendingStart } = useCallChipTranscribeStore.getState();
  if (pendingStart === null || pendingStart.meetingKey !== meetingKey) {
    return false;
  }
  const presence = useCallPresenceStore.getState().snapshot;
  const { snapshot } = useCallChipRecorderStore.getState();
  return (
    isCallStillOn({ call: pendingStart.call, presence, now }) &&
    !isOtherMeetingHeld({ snapshot, meetingKey, now })
  );
};

export const resumeTranscribeAfterModel = async ({ meetingKey, now }: Params): Promise<void> => {
  useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
  if (!isStartDue({ meetingKey, now })) {
    dropPendingStart({ meetingKey });
    await abandonTranscribeStart({ meetingKey });
    return;
  }
  try {
    const snapshot = await meetingRecorderCommands.start({
      meetingKey,
      hasConsent: callNoticeMemo.read(),
    });
    settlePendingStart({ snapshot, now });
  } catch (error: unknown) {
    dropPendingStart({ meetingKey });
    await abandonTranscribeStart({ meetingKey });
    showChipFault({ title: TRANSCRIBE_CHIP_COPY.failedTitle, error, retry: null });
  }
};
