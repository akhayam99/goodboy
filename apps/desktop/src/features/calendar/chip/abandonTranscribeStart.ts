import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { discardEmptyAdHocMeeting } from './discardEmptyAdHocMeeting';
import { reportChipError } from './reportChipError';

type Params = {
  readonly meetingKey: string;
};

export const abandonTranscribeStart = async ({ meetingKey }: Params): Promise<void> => {
  const { intent } = useCallChipTranscribeStore.getState();
  if (intent.kind === 'model' && intent.meetingKey === meetingKey) {
    useCallChipTranscribeStore.setState({ intent: { kind: 'none' } });
  }
  await discardEmptyAdHocMeeting({ meetingKey }).catch((error: unknown) =>
    reportChipError({ title: "Couldn't remove the empty meeting", error }),
  );
};
