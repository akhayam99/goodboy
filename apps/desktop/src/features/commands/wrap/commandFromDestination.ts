import type { ArgSchema } from '../argSchema';
import type { Blocked } from '../blocked';
import type { CommandPage } from '../commandPage';
import type { CommandPhrases } from '../commandPhrases';
import { eraseCommand } from '../eraseCommand';
import type { TouchedId } from '../stepOutcome';
import type { AnyVoiceCommand, CommandReadParams } from '../voiceCommand';

type ArgsParams<A> = {
  readonly args: A;
};

type Params<A> = {
  readonly id: string;
  readonly area: string;
  readonly page: CommandPage;
  readonly args: ArgSchema<A>;
  readonly phrases: CommandPhrases;
  readonly pre: (params: CommandReadParams<A>) => Blocked | null;
  readonly describe: (params: CommandReadParams<A>) => string;
  readonly open: (params: ArgsParams<A>) => void;
  readonly touched: (params: ArgsParams<A>) => ReadonlyArray<TouchedId>;
};

export const commandFromDestination = <A>({
  id,
  area,
  page,
  args,
  phrases,
  pre,
  describe,
  open,
  touched,
}: Params<A>): AnyVoiceCommand =>
  eraseCommand<A>({
    command: {
      id,
      area,
      page,
      args,
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      source: { kind: 'destination' },
      pre,
      describe,
      run: async ({ args: given }) => {
        open({ args: given });
        return { isOk: true, touched: touched({ args: given }) };
      },
    },
  });
