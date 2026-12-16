import { startPortsOf } from '../../companion/actions/startPorts';
import type { AnyVoiceCommand } from '../voiceCommand';
import { recordLaunchOf } from './recordLaunchOf';

export const RECORD_LAUNCH: AnyVoiceCommand = recordLaunchOf({
  ports: startPortsOf({
    resolveTask: async () => {
      throw new Error('A spoken start reads the issue from the inbox');
    },
  }),
});
