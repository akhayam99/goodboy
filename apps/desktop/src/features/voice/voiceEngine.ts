import { COMMAND_STARTS } from '../commands/commandStarts';
import { VoiceFloat } from './components/VoiceAnywhere/VoiceFloat';
import { voicePortsOf } from './voicePortsOf';

export const VOICE_ENGINE = {
  commandStarts: COMMAND_STARTS,
  portsOf: voicePortsOf,
  Float: VoiceFloat,
};

export type VoiceEngine = typeof VOICE_ENGINE;
