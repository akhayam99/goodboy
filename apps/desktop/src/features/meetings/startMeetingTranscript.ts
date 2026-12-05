import { abandonTranscribeStart } from '../calendar/chip/abandonTranscribeStart';
import { reportChipError } from '../calendar/chip/reportChipError';
import { startCapture } from '../calendar/chip/startCapture';
import { transcribableStatusOf } from '../calendar/chip/transcribableStatusOf';

type Params = {
  readonly meetingKey: string;
  readonly title: string;
};

export const startMeetingTranscript = async ({ meetingKey, title }: Params): Promise<void> => {
  try {
    const status = await transcribableStatusOf();
    if (status === null) {
      return;
    }
    await startCapture({ status, meetingKey, title });
  } catch (error: unknown) {
    await abandonTranscribeStart({ meetingKey });
    reportChipError({ title: "Couldn't start transcribing", error });
  }
};
