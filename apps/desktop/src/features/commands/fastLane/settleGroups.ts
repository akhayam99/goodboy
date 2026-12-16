import type { VoiceFocusRef } from '@goodboy/types';
import type { PlanInputStep } from '../plan';
import type { VoicePorts } from '../voicePorts';
import type { FastGroup } from './fastTypes';
import { isReadyStep } from './isReadyStep';

type Params = {
  readonly groups: ReadonlyArray<FastGroup>;
  readonly ports: VoicePorts;
  readonly focus?: ReadonlyArray<VoiceFocusRef>;
};

export const settleGroups = async ({
  groups,
  ports,
  focus = [],
}: Params): Promise<ReadonlyArray<PlanInputStep> | null> => {
  for (const group of groups) {
    const ready: PlanInputStep[] = [];
    for (const step of group) {
      if (await isReadyStep({ step, ports, focus })) {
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
