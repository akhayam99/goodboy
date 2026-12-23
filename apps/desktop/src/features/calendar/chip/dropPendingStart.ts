import { useCallChipTranscribeStore } from './callChipTranscribeStore';

type Params = {
  readonly meetingKey: string;
};

export const dropPendingStart = ({ meetingKey }: Params): void => {
  if (useCallChipTranscribeStore.getState().pendingStart?.meetingKey === meetingKey) {
    useCallChipTranscribeStore.setState({ pendingStart: null });
  }
};
