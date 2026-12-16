import type { ResolvedArgs } from './resolvedArgs';
import { typedArgsOf } from './typedArgsOf';
import type { AnyVoiceCommand, VoiceCommand } from './voiceCommand';

type Params<A> = {
  readonly command: VoiceCommand<A>;
};

type ArgsParams = {
  readonly args: ResolvedArgs;
};

const BAD_ARGS = "I couldn't read the details of that command.";

export const eraseCommand = <A>({ command }: Params<A>): AnyVoiceCommand => {
  const confirmNow = command.confirmNow;
  const typedOf = ({ args }: ArgsParams): A | null => typedArgsOf({ schema: command.args, args });
  return {
    id: command.id,
    area: command.area,
    page: command.page,
    args: command.args,
    effect: command.effect,
    risk: command.risk,
    undo: command.undo,
    source: command.source,
    ...(command.verb === undefined ? {} : { verb: command.verb }),
    ...(command.restoredText === undefined ? {} : { restoredText: command.restoredText }),
    ...(command.keptNoun === undefined ? {} : { keptNoun: command.keptNoun }),
    pre: ({ args, state }) => {
      const typed = typedOf({ args });
      return typed === null ? { reason: BAD_ARGS } : command.pre({ args: typed, state });
    },
    ...(confirmNow === undefined
      ? {}
      : {
          confirmNow: ({ args, state }) => {
            const typed = typedOf({ args });
            return typed === null ? null : confirmNow({ args: typed, state });
          },
        }),
    describe: ({ args, state }) => {
      const typed = typedOf({ args });
      return typed === null ? 'Unknown command' : command.describe({ args: typed, state });
    },
    run: async ({ args, env }) => {
      const typed = typedOf({ args });
      return typed === null ? { isOk: false, reason: BAD_ARGS } : command.run({ args: typed, env });
    },
  };
};
