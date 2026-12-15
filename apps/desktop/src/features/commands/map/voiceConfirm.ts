import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_CONFIRM: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.confirm',
  control: 'confirm',
  args: {},
  phrases: {
    it: ['sì', 'sì, conferma', 'conferma', 'ok vai', 'fallo'],
    en: ['yes', 'yes, confirm', 'confirm', 'go ahead', 'do it'],
  },
  describe: () => 'Confirm the step that waits',
});
