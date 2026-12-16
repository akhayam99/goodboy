import { startPortsOf } from '../../companion/actions/startPorts';
import type { AnyVoiceCommand } from '../voiceCommand';
import { sessionStartRunOf } from './sessionStartRunOf';

export const SESSION_START_RUN: AnyVoiceCommand = sessionStartRunOf({
  ports: startPortsOf({
    resolveTask: async () => {
      throw new Error('A spoken run names no task');
    },
  }),
});
