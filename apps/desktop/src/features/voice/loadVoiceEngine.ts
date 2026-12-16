import type { VoiceEngine } from './voiceEngine';
import { voiceEngineSlot } from './voiceEngineSlot';

export const loadVoiceEngine = async (): Promise<VoiceEngine> => {
  const { VOICE_ENGINE } = await import('./voiceEngine');
  voiceEngineSlot.engine = VOICE_ENGINE;
  return VOICE_ENGINE;
};
