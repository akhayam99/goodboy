import type { PlanStep, ScreenContext } from '../../../../features/commands/plan';
import type { RawArg } from '../../../../features/commands/rawArgs';
import type { ResolvedArgs } from '../../../../features/commands/resolvedArgs';
import { deixisOf } from '../../../../features/commands/resolve/deixisOf';
import { objectKindOf } from '../../../../features/commands/resolve/objectKindOf';
import { riskOf } from '../../../../features/commands/riskOf';
import { settledCommandOf } from '../../../../features/commands/settledCommandOf';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { PlanRun } from '../planPorts';
import type { GetFn } from '../types';

type Params = {
  readonly get: GetFn;
  readonly step: PlanStep;
  readonly screen: ScreenContext;
  readonly run: PlanRun;
};

export type PlainStep = {
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly text: string;
  readonly quoted: string | null;
};

type RawParams = {
  readonly raw: RawArg | undefined;
};

const isFromEarlierStep = ({ raw }: RawParams): boolean => {
  if (raw === undefined || typeof raw === 'number') {
    return false;
  }
  if (typeof raw === 'object' && 'handle' in raw) {
    return false;
  }
  if (typeof raw === 'object' && 'from' in raw) {
    return true;
  }
  return deixisOf({ spoken: typeof raw === 'string' ? raw : raw.spoken }) === 'outcome';
};

type PointsParams = {
  readonly command: AnyVoiceCommand;
  readonly step: PlanStep;
};

const pointsBack = ({ command, step }: PointsParams): boolean =>
  Object.entries(command.args).some(
    ([name, spec]) =>
      objectKindOf({ kind: spec.kind }) !== null &&
      step.picked[name] === undefined &&
      isFromEarlierStep({ raw: step.raw[name] }),
  );

export const plainStepOf = async ({
  get,
  step,
  screen,
  run,
}: Params): Promise<PlainStep | null> => {
  const command = run.ports.commands.find((candidate) => candidate.id === step.commandId);
  if (command === undefined || pointsBack({ command, step })) {
    return null;
  }
  const result = await run.ports.resolveArgs({
    schema: command.args,
    raw: step.raw,
    picked: step.picked,
    outcomes: [],
    screen,
    risk: riskOf({ command }),
    state: get(),
    focus: run.focus,
    ...(run.handles === undefined ? {} : { handles: run.handles }),
  });
  if (result.kind !== 'resolved' || result.fromEarlier !== undefined) {
    return null;
  }
  const state = get();
  const settled = settledCommandOf({
    command,
    args: result.args,
    commands: run.ports.commands,
    state,
  });
  const facts = { args: settled.args, state };
  return {
    ...settled,
    text: settled.command.describe(facts),
    quoted: settled.command.quote?.(facts) ?? null,
  };
};
