import type { VoiceEngine } from './voiceEngine';

type VoiceEngineSlot = {
  engine: VoiceEngine | null;
};

export const voiceEngineSlot: VoiceEngineSlot = { engine: null };
