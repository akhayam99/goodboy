import { useReplyVoices } from '../hooks/useReplyVoices';
import { useVoiceControl } from '../hooks/useVoiceControl';
import { useVoiceWatches } from '../hooks/useVoiceWatches';

export const VoiceControlBridge = () => {
  useVoiceControl();
  useVoiceWatches();
  useReplyVoices();
  return null;
};
