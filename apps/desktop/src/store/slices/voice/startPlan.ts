import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { CONTROL_ONLY } from '../../../features/commands/controlOnly';
import { liveThreadIdOf } from '../../../features/voice/thread/liveThreadIdOf';
import { turnPlaceOf } from '../../../features/voice/turnPlaceOf';
import { withoutCallOf } from '../../../features/voice/withoutCallOf';
import { LOOP_KEY } from './loopKey';
import { PLAN_KEY } from './planKey';
import type { LoopRuns } from './loopRuns';
import { refusePlan } from './refusePlan';
import type { PlanPorts } from './planPorts';
import { runVoicePlan } from './runVoicePlan';
import { seedPlan } from './seedPlan';
import { closeLoopTurn } from './closeLoopTurn';
import { REPLACED_BY_NEWER } from './replacedByNewer';
import { stopLoop } from './stopLoop';
import { syncPlanHistory } from './syncPlanHistory';
import type { GetFn, SetFn, StartPlanParams } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
  readonly planPorts: PlanPorts;
  readonly runs: LoopRuns;
};

export const startPlan =
  ({ set, get, latest, planPorts, runs }: Deps) =>
  async ({
    planId = crypto.randomUUID(),
    utterance,
    language = null,
    source = 'typed',
    steps,
    ports,
    focus = [],
    workspaceId = null,
    origin = 'user',
    isOpenMic = false,
  }: StartPlanParams): Promise<string> => {
    runs.abort();
    latest.cancel({ key: LOOP_KEY });
    stopLoop({ set, get, text: REPLACED_BY_NEWER });
    void closeLoopTurn({ set, get, text: REPLACED_BY_NEWER });
    const meta = {
      threadId: liveThreadIdOf({ thread: get().voiceThread, workspaceId }),
      workspaceId,
      origin,
      place: turnPlaceOf({ state: get(), focus }),
    };
    const claim = latest.claim({ key: PLAN_KEY });
    const run = {
      ports,
      isCurrent: claim.isCurrent,
      focus,
      workspaceId,
      isOpenMic,
      isHeldKey: source === 'voice' && !isOpenMic,
      threadId: workspaceId === null ? null : get().ensureVoiceTopic({ workspaceId }),
      ...(origin === 'user' ? { said: withoutCallOf({ text: utterance }) } : {}),
    };
    planPorts.save({ planId, run });
    seedPlan({
      set,
      planId,
      utterance,
      language,
      source,
      steps,
      screen: ports.readScreen(),
    });
    const isControlInPlan = steps.some(
      (step) =>
        ports.commands.find((command) => command.id === step.commandId)?.control !== undefined,
    );
    if (isControlInPlan) {
      refusePlan({ set, planId, reason: CONTROL_ONLY });
      await syncPlanHistory({ set, get, planId, meta });
      return planId;
    }
    await syncPlanHistory({ set, get, planId, meta });
    await runVoicePlan({ set, get, planId, fromIndex: 0, run });
    return planId;
  };
