import { callNoticeMemo } from '../../meeting-recorder/callNoticeMemo';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { abandonTranscribeStart } from './abandonTranscribeStart';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { showChipFault } from './showChipFault';
import { TRANSCRIBE_CHIP_COPY } from './transcribeChipCopy';

type Params = {
  readonly meetingKey: string;
};

export const resumeTranscribeAfterModel = async ({ meetingKey }: Params): Promise<void> => {
  useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
  try {
    await meetingRecorderCommands.start({ meetingKey, hasConsent: callNoticeMemo.read() });
  } catch (error: unknown) {
    await abandonTranscribeStart({ meetingKey });
    showChipFault({ title: TRANSCRIBE_CHIP_COPY.failedTitle, error, retry: null });
  }
};
