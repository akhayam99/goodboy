import { useVoiceControl } from '../hooks/useVoiceControl';
import { useVoiceWatches } from '../hooks/useVoiceWatches';

export const VoiceControlBridge = () => {
  useVoiceControl();
  useVoiceWatches();
  return null;
};
