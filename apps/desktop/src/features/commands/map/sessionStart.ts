import { startPortsOf } from '../../companion/actions/startPorts';
import type { AnyVoiceCommand } from '../voiceCommand';
import { sessionStartOf } from './sessionStartOf';

export const SESSION_START: AnyVoiceCommand = sessionStartOf({
  ports: startPortsOf({
    resolveTask: async () => {
      throw new Error('A spoken start names no task');
    },
  }),
});
