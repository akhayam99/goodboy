import { useAwayAlertsStore } from '../../notifications/away/awayAlertsStore';
import { isMainWindow } from '../../workspace/window';
import { CallChipViewSync } from './CallChipViewSync';
import { useCallChipBridge } from './hooks/useCallChipBridge';
import { useCallExpect } from './hooks/useCallExpect';
import { useCallOffer } from './hooks/useCallOffer';
import { useCalendarNotices } from './hooks/useCalendarNotices';
import { useCallPresence } from './hooks/useCallPresence';
import { useChipTranscribe } from './hooks/useChipTranscribe';

export const CallChipBridge = () => {
  const { isChipShown, onShowFailed } = useCallChipBridge();
  const { transcribe, canTranscribe, isTranscribeOffered } = useChipTranscribe();
  const isChipOn = useAwayAlertsStore((state) => state.isCallChipOn);
  useCallPresence({ isOn: isChipOn && isTranscribeOffered });
  useCallExpect({ isOn: isChipOn && isTranscribeOffered });
  useCallOffer({ canOffer: canTranscribe });
  useCalendarNotices({});
  const isShown = isChipShown || (isMainWindow() && transcribe !== null);
  return isShown ? (
    <CallChipViewSync
      onShowFailed={onShowFailed}
      transcribe={transcribe}
      canTranscribe={canTranscribe}
    />
  ) : null;
};
