import { useReplyVoices } from '../hooks/useReplyVoices';
import { useSpokenReply } from '../hooks/useSpokenReply';
import { useVoiceControl } from '../hooks/useVoiceControl';
import { useVoiceWatches } from '../hooks/useVoiceWatches';
import { useVoiceWords } from '../../../shared/hooks/useVoiceWords';

export const VoiceControlBridge = () => {
  useVoiceControl();
  useVoiceWatches();
  useVoiceWords();
  useReplyVoices();
  useSpokenReply();
  return null;
};
