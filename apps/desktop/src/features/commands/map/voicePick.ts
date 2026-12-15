import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type PickArgs = {
  readonly index: number;
};

export const VOICE_PICK: AnyVoiceCommand = controlCommand<PickArgs>({
  id: 'voice.pick',
  control: 'pick',
  args: { index: { kind: 'number' } },
  phrases: {
    it: ['il secondo', 'la prima', 'numero tre'],
    en: ['the second one', 'the first', 'number three'],
  },
  describe: ({ args }) => `Pick number ${args.index}`,
});
