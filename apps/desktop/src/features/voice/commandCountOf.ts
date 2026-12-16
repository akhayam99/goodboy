import type { AnyVoiceCommand } from '../commands/voiceCommand';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

export const commandCountOf = ({ commands }: Params): number =>
  new Set(commands.map((command) => command.id)).size;
