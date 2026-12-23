import { callNoticeMemo } from '../../meeting-recorder/callNoticeMemo';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';
import { transcribeCommands } from '../../../shared/speechModel/transcribeCommands';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import { settlePendingStart } from './settlePendingStart';

type Params = {
  readonly status: ModelStatus;
  readonly meetingKey: string;
  readonly title: string;
};

export const startCapture = async ({ status, meetingKey, title }: Params): Promise<void> => {
  if (status.state === 'ready') {
    const snapshot = await meetingRecorderCommands.start({
      meetingKey,
      hasConsent: callNoticeMemo.read(),
    });
    settlePendingStart({ snapshot, now: Date.now() });
    return;
  }
  useCallChipTranscribeStore.setState({ intent: { kind: 'model', meetingKey, title } });
  if (status.state === 'idle' || status.state === 'failed') {
    await transcribeCommands.retry();
  }
};
