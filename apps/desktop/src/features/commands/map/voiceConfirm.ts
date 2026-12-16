import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_CONFIRM: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.confirm',
  control: 'confirm',
  args: {},
  phrases: {
    it: ['sì', 'sì, conferma', 'conferma', 'ok vai', 'fallo', 'vai', 'procedi', 'sì, fallo pure'],
    en: ['yes', 'yes, confirm', 'confirm', 'go ahead', 'do it', 'yes please', 'sure', 'go for it'],
    es: ['sí', 'confirma', 'hazlo', 'adelante'],
    fr: ['oui', 'confirme', 'vas-y'],
    de: ['ja', 'bestätigen', 'mach es'],
  },
  describe: () => 'Confirm the step that waits',
});
