import { isMainWindow } from '../../workspace/window';
import { CallChipViewSync } from './CallChipViewSync';
import { useCallChipBridge } from './hooks/useCallChipBridge';
import { useChipTranscribe } from './hooks/useChipTranscribe';

export const CallChipBridge = () => {
  const { isChipShown, onShowFailed } = useCallChipBridge();
  const { transcribe, canTranscribe } = useChipTranscribe();
  const isShown = isChipShown || (isMainWindow() && transcribe !== null);
  return isShown ? (
    <CallChipViewSync
      onShowFailed={onShowFailed}
      transcribe={transcribe}
      canTranscribe={canTranscribe}
    />
  ) : null;
};
