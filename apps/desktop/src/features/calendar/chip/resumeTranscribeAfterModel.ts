import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { abandonTranscribeStart } from './abandonTranscribeStart';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { reportChipError } from './reportChipError';

type Params = {
  readonly meetingKey: string;
};

export const resumeTranscribeAfterModel = async ({ meetingKey }: Params): Promise<void> => {
  useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
  try {
    await meetingRecorderCommands.start({ meetingKey, hasConsent: false });
  } catch (error: unknown) {
    reportChipError({ title: "Couldn't start transcribing", error });
    await abandonTranscribeStart({ meetingKey });
  }
};
