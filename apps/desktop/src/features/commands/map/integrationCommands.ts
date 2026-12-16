import type { AnyVoiceCommand } from '../voiceCommand';
import { INTEGRATION_CHECK } from './integrationCheck';
import { INTEGRATION_DISCONNECT } from './integrationDisconnect';
import { INTEGRATION_OPEN_TASKS } from './integrationOpenTasks';

export const INTEGRATION_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  INTEGRATION_CHECK,
  INTEGRATION_DISCONNECT,
  INTEGRATION_OPEN_TASKS,
];
