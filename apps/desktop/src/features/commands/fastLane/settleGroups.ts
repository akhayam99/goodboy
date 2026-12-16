import type { PlanInputStep } from '../plan';
import type { VoicePorts } from '../voicePorts';
import type { FastGroup } from './fastTypes';
import { isReadyStep } from './isReadyStep';

type Params = {
  readonly groups: ReadonlyArray<FastGroup>;
  readonly ports: VoicePorts;
};

export const settleGroups = async ({
  groups,
  ports,
}: Params): Promise<ReadonlyArray<PlanInputStep> | null> => {
  for (const group of groups) {
    const ready: PlanInputStep[] = [];
    for (const step of group) {
      if (await isReadyStep({ step, ports })) {
        ready.push(step);
      }
    }
    if (ready.length === 1) {
      return ready;
    }
    if (ready.length > 1) {
      return null;
    }
  }
  return null;
};
