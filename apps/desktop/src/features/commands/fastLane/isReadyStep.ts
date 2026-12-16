import type { PlanInputStep } from '../plan';
import { riskOf } from '../riskOf';
import type { VoicePorts } from '../voicePorts';

type Params = {
  readonly step: PlanInputStep;
  readonly ports: VoicePorts;
};

export const isReadyStep = async ({ step, ports }: Params): Promise<boolean> => {
  const command = ports.commands.find((candidate) => candidate.id === step.commandId);
  if (command === undefined) {
    return false;
  }
  if (Object.keys(step.args).length === 0) {
    return true;
  }
  const result = await ports.resolveArgs({
    schema: command.args,
    raw: step.args,
    picked: {},
    outcomes: [],
    screen: ports.readScreen(),
    risk: riskOf({ command }),
    state: ports.env.getState(),
  });
  return result.kind !== 'notFound';
};
