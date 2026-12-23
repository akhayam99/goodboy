import { callNoticeMemo } from '../../meeting-recorder/callNoticeMemo';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { abandonTranscribeStart } from './abandonTranscribeStart';
import { useCallChipRecorderStore } from './callChipRecorderStore';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import type { ChipCall } from './callChipTypes';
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

const dueCallOf = ({ meetingKey, now }: Params): ChipCall | null => {
  const { pendingStart } = useCallChipTranscribeStore.getState();
  if (pendingStart === null || pendingStart.meetingKey !== meetingKey) {
    return null;
  }
  const { call } = pendingStart;
  const presence = useCallPresenceStore.getState().snapshot;
  const { snapshot } = useCallChipRecorderStore.getState();
  const isDue =
    isCallStillOn({ call, presence, now }) && !isOtherMeetingHeld({ snapshot, meetingKey, now });
  return isDue ? call : null;
};

export const resumeTranscribeAfterModel = async ({ meetingKey, now }: Params): Promise<void> => {
  useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
  const call = dueCallOf({ meetingKey, now });
  if (call === null) {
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
    showChipFault({ title: TRANSCRIBE_CHIP_COPY.failedTitle, error, retry: 'transcribe', call });
  }
};
