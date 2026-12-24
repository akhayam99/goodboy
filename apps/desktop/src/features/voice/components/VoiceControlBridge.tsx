import { useReplyVoices } from '../hooks/useReplyVoices';
import { useSpokenReply } from '../hooks/useSpokenReply';
import { useVoiceControl } from '../hooks/useVoiceControl';
import { useVoiceWatches } from '../hooks/useVoiceWatches';

export const VoiceControlBridge = () => {
  useVoiceControl();
  useVoiceWatches();
  useReplyVoices();
  useSpokenReply();
  return null;
};
