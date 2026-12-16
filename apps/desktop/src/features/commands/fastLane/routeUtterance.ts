import type { PlanInputStep } from '../plan';
import type { VoicePorts } from '../voicePorts';
import { matchFastLane } from './matchFastLane';
import { settleGroups } from './settleGroups';

type Params = {
  readonly text: string;
  readonly language: string | null;
  readonly ports: VoicePorts;
};

export const routeUtterance = async ({
  text,
  language,
  ports,
}: Params): Promise<ReadonlyArray<PlanInputStep> | null> => {
  const verdict = matchFastLane({ text, commands: ports.commands });
  if (verdict.kind === 'match') {
    const steps = await settleGroups({ groups: verdict.groups, ports });
    if (steps !== null) {
      return steps;
    }
  }
  return ports.understand({ text, language });
};
