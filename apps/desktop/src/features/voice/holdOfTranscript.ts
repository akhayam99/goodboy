import { dictationHoldPort } from '../../shared/dictation/dictationHoldPort';
import type { DictationHold } from '../../shared/dictation/dictationTypes';

type Params = {
  readonly captureId: string;
};

export const holdOfTranscript = ({ captureId }: Params): DictationHold | null => {
  const { current, awaited } = dictationHoldPort;
  if (current?.captureId === captureId) {
    return current;
  }
  const earlier = awaited.find((hold) => hold.captureId === captureId);
  if (earlier !== undefined) {
    return earlier;
  }
  if (current === null || current.captureId !== null || current.afterCaptureId === captureId) {
    return null;
  }
  return current;
};
