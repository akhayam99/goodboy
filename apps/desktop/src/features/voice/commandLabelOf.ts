import type { AnyVoiceCommand } from '../commands/voiceCommand';
import { commandNameOf } from './commandNameOf';

type Params = {
  readonly command: AnyVoiceCommand;
};

export const commandLabelOf = ({ command }: Params): string =>
  commandNameOf({ commandId: command.id, verb: command.verb });
