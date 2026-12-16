import type { AnyVoiceCommand } from '../voiceCommand';
import { PROVIDER_CHECK } from './providerCheck';
import { PROVIDER_DISCONNECT } from './providerDisconnect';
import { PROVIDER_REAUTH } from './providerReauth';

export const PROVIDER_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  PROVIDER_CHECK,
  PROVIDER_REAUTH,
  PROVIDER_DISCONNECT,
];
