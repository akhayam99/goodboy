import type { VoiceFocusRef } from '@goodboy/types';
import type { PlanInputStep } from '../plan';
import { valueKeyOf } from '../resolve/valueKeyOf';
import { riskOf } from '../riskOf';
import type { VoicePorts } from '../voicePorts';

type Params = {
  readonly step: PlanInputStep;
  readonly ports: VoicePorts;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
};

const NOT_FROM_FOCUS = Number.POSITIVE_INFINITY;

export const focusRankOf = async ({ step, ports, focus }: Params): Promise<number | null> => {
  const command = ports.commands.find((candidate) => candidate.id === step.commandId);
  if (command === undefined) {
    return null;
  }
  if (Object.keys(step.args).length === 0) {
    return NOT_FROM_FOCUS;
  }
  const result = await ports.resolveArgs({
    schema: command.args,
    raw: step.args,
    picked: {},
    outcomes: [],
    screen: ports.readScreen(),
    risk: riskOf({ command }),
    state: ports.env.getState(),
    focus,
  });
  if (result.kind === 'notFound' || (result.kind === 'clarify' && result.isNear === true)) {
    return null;
  }
  if (result.kind !== 'resolved') {
    return NOT_FROM_FOCUS;
  }
  const ranks = (result.fromEarlier ?? []).flatMap((name) => {
    const value = result.args[name];
    const key = value === undefined ? null : valueKeyOf({ value });
    const at = focus.findIndex((ref) => ref.id === key);
    return at < 0 ? [] : [at];
  });
  return ranks.length === 0 ? NOT_FROM_FOCUS : Math.min(...ranks);
};
