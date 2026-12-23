import type { AppStore } from '../../store/store';
import type { ResolvedArgs } from './resolvedArgs';
import type { AnyVoiceCommand } from './voiceCommand';

type Params = {
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly state: AppStore;
};

type Settled = {
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
};

export const settledCommandOf = ({ command, args, commands, state }: Params): Settled => {
  const movedId = command.movesTo?.({ args, state }) ?? null;
  const moved =
    movedId === null ? undefined : commands.find((candidate) => candidate.id === movedId);
  if (moved === undefined) {
    return { command, args };
  }
  return {
    command: moved,
    args: Object.fromEntries(
      Object.entries(args).filter(([name]) => Object.hasOwn(moved.args, name)),
    ),
  };
};
