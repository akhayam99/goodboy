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
  const isLeaving = command.isLeaving;
  const isSaid = command.isSaid;
  const movesTo = command.movesTo;
  const quote = command.quote;
  const seen = command.seen;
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
    phrases: command.phrases,
    ...(command.verb === undefined ? {} : { verb: command.verb }),
    ...(command.control === undefined ? {} : { control: command.control }),
    ...(command.restoredText === undefined ? {} : { restoredText: command.restoredText }),
    ...(command.keptNoun === undefined ? {} : { keptNoun: command.keptNoun }),
    ...(command.canRunWhenSaid === undefined ? {} : { canRunWhenSaid: command.canRunWhenSaid }),
    ...(command.isHeldKeyOnly === undefined ? {} : { isHeldKeyOnly: command.isHeldKeyOnly }),
    ...(command.canRunAfterOutsideText === undefined
      ? {}
      : { canRunAfterOutsideText: command.canRunAfterOutsideText }),
    ...(command.isHeldAfterOutsideText === undefined
      ? {}
      : { isHeldAfterOutsideText: command.isHeldAfterOutsideText }),
    pre: ({ args, state, said }) => {
      const typed = typedOf({ args });
      return typed === null ? { reason: BAD_ARGS } : command.pre({ args: typed, state, said });
    },
    ...(confirmNow === undefined
      ? {}
      : {
          confirmNow: ({ args, state }) => {
            const typed = typedOf({ args });
            return typed === null ? null : confirmNow({ args: typed, state });
          },
        }),
    ...(movesTo === undefined
      ? {}
      : {
          movesTo: ({ args, state }) => {
            const typed = typedOf({ args });
            return typed === null ? null : movesTo({ args: typed, state });
          },
        }),
    ...(isLeaving === undefined
      ? {}
      : {
          isLeaving: ({ args, state }) => {
            const typed = typedOf({ args });
            return typed !== null && isLeaving({ args: typed, state });
          },
        }),
    ...(isSaid === undefined
      ? {}
      : {
          isSaid: ({ args, state, said }) => {
            const typed = typedOf({ args });
            return typed !== null && isSaid({ args: typed, state, said });
          },
        }),
    ...(quote === undefined
      ? {}
      : {
          quote: ({ args, state }) => {
            const typed = typedOf({ args });
            return typed === null ? null : quote({ args: typed, state });
          },
        }),
    ...(seen === undefined
      ? {}
      : {
          seen: ({ args, state }) => {
            const typed = typedOf({ args });
            return typed === null ? {} : seen({ args: typed, state });
          },
        }),
    ...(command.prepare === undefined ? {} : { prepare: command.prepare }),
    describe: ({ args, state }) => {
      const typed = typedOf({ args });
      return typed === null ? 'Unknown command' : command.describe({ args: typed, state });
    },
    run: async ({ args, env, seen: read, key }) => {
      const typed = typedOf({ args });
      return typed === null
        ? { isOk: false, reason: BAD_ARGS }
        : command.run({
            args: typed,
            env,
            ...(read === undefined ? {} : { seen: read }),
            ...(key === undefined ? {} : { key }),
          });
    },
  };
};
