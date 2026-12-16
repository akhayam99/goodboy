import type { VoiceFocusRef } from '@goodboy/types';
import type { PlanInputStep } from '../plan';
import type { VoicePorts } from '../voicePorts';
import type { FastGroup } from './fastTypes';
import { focusRankOf } from './focusRankOf';

type Params = {
  readonly groups: ReadonlyArray<FastGroup>;
  readonly ports: VoicePorts;
  readonly focus?: ReadonlyArray<VoiceFocusRef>;
};

type Ranked = {
  readonly step: PlanInputStep;
  readonly rank: number;
};

export const settleGroups = async ({
  groups,
  ports,
  focus = [],
}: Params): Promise<ReadonlyArray<PlanInputStep> | null> => {
  const closest = groups[0];
  if (closest === undefined) {
    return null;
  }
  const ready: Ranked[] = [];
  for (const step of closest) {
    const rank = await focusRankOf({ step, ports, focus });
    if (rank !== null) {
      ready.push({ step, rank });
    }
  }
  const best = Math.min(...ready.map((item) => item.rank));
  const winners = ready.filter((item) => item.rank === best);
  const only = winners[0];
  return winners.length === 1 && only !== undefined ? [only.step] : null;
};
