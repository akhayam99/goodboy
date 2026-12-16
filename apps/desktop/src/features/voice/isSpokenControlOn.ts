import type { AnyVoiceCommand } from '../commands/voiceCommand';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const SPOKEN_CONFIRM = 'voice.confirm';

export const isSpokenControlOn = ({ commands }: Params): boolean =>
  commands.some((command) => command.id === SPOKEN_CONFIRM);
