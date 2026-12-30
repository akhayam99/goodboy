import { dictationHoldPort } from '../../shared/dictation/dictationHoldPort';

type Params = {
  readonly captureId: string;
};

export const keepDictation = ({ captureId }: Params): void => {
  dictationHoldPort.keptCaptureId = captureId;
  const hold = dictationHoldPort.current;
  if (hold !== null) {
    hold.captureId = captureId;
  }
};
