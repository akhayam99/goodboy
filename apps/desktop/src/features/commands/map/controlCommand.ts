import type { ArgSchema } from '../argSchema';
import type { CommandPhrases } from '../commandPhrases';
import type { ControlKind } from '../controlKind';
import type { AnyVoiceCommand, CommandReadParams } from '../voiceCommand';
import { CONTROL_ONLY } from '../controlOnly';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type Params<A> = {
  readonly id: string;
  readonly control: ControlKind;
  readonly args: ArgSchema<A>;
  readonly phrases: CommandPhrases;
  readonly describe: (params: CommandReadParams<A>) => string;
};

export const controlCommand = <A>({
  id,
  control,
  args,
  phrases,
  describe,
}: Params<A>): AnyVoiceCommand =>
  commandFromStoreWrite<A>({
    command: {
      id,
      area: 'voice',
      page: 'anywhere',
      args,
      effect: 'write',
      risk: 'act',
      undo: 'none',
      control,
      phrases,
      pre: () => ({ reason: CONTROL_ONLY }),
      describe,
      run: async () => ({ isOk: false, reason: CONTROL_ONLY }),
    },
  });
