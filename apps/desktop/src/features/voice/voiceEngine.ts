import { COMMAND_STARTS } from '../commands/commandStarts';
import { voicePortsOf } from './voicePortsOf';

export const VOICE_ENGINE = {
  commandStarts: COMMAND_STARTS,
  portsOf: voicePortsOf,
};

export type VoiceEngine = typeof VOICE_ENGINE;
