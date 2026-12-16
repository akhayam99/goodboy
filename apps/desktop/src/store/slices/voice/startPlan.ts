import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { CONTROL_ONLY } from '../../../features/commands/controlOnly';
import { PLAN_KEY } from './planKey';
import { refusePlan } from './refusePlan';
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
    focus = [],
    workspaceId = null,
    isGuessed = false,
  }: StartPlanParams): Promise<string> => {
    const planId = crypto.randomUUID();
    const claim = latest.claim({ key: PLAN_KEY });
    const run = { ports, isCurrent: claim.isCurrent, focus, workspaceId };
    planPorts.save({ planId, run });
    seedPlan({
      set,
      planId,
      utterance,
      language,
      source,
      isGuessed,
      steps,
      screen: ports.readScreen(),
    });
    const isControlInPlan = steps.some(
      (step) =>
        ports.commands.find((command) => command.id === step.commandId)?.control !== undefined,
    );
    if (isControlInPlan) {
      refusePlan({ set, planId, reason: CONTROL_ONLY });
      await syncPlanHistory({ set, get, planId });
      return planId;
    }
    await syncPlanHistory({ set, get, planId });
    await runVoicePlan({ set, get, planId, fromIndex: 0, run });
    return planId;
  };
