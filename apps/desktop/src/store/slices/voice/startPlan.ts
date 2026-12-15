import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { PLAN_KEY } from './planKey';
import type { PlanPorts } from './planPorts';
import { runVoicePlan } from './runVoicePlan';
import { seedPlan } from './seedPlan';
import { syncPlanHistory } from './syncPlanHistory';
import type { GetFn, SetFn, StartPlanParams } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
  readonly planPorts: PlanPorts;
};

export const startPlan =
  ({ set, get, latest, planPorts }: Deps) =>
  async ({
    utterance,
    language = null,
    source = 'typed',
    steps,
    ports,
  }: StartPlanParams): Promise<string> => {
    const planId = crypto.randomUUID();
    const claim = latest.claim({ key: PLAN_KEY });
    const run = { ports, isCurrent: claim.isCurrent };
    planPorts.save({ planId, run });
    seedPlan({ set, planId, utterance, language, source, steps, screen: ports.readScreen() });
    await syncPlanHistory({ set, get, planId });
    await runVoicePlan({ set, get, planId, fromIndex: 0, run });
    return planId;
  };
