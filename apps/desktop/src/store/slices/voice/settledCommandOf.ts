import type { ResolvedArgs } from '../../../features/commands/resolvedArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { patchStep } from './patchStep';
import type { PlanRun } from './planPorts';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planId: string;
  readonly index: number;
  readonly run: PlanRun;
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
};

type Settled = {
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
};

export const settledCommandOf = ({
  set,
  get,
  planId,
  index,
  run,
  command,
  args,
}: Params): Settled => {
  const movedId = command.movesTo?.({ args, state: get() }) ?? null;
  const moved =
    movedId === null ? undefined : run.ports.commands.find((candidate) => candidate.id === movedId);
  if (moved === undefined) {
    return { command, args };
  }
  const kept = Object.fromEntries(
    Object.entries(args).filter(([name]) => Object.hasOwn(moved.args, name)),
  );
  patchStep({ set, planId, index, patch: { commandId: moved.id, resolved: kept } });
  return { command: moved, args: kept };
};
