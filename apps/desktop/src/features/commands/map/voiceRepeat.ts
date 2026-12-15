import type { Plan, PlanStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

type Failed = {
  readonly plan: Plan;
  readonly step: PlanStep;
};

const NOTHING = 'There is nothing to repeat.';

type PlanParams = {
  readonly plan: Plan | null;
};

const failedStepOf = ({ plan }: PlanParams): Failed | null => {
  const step = plan?.steps.find((candidate) => candidate.status === 'failed');
  return plan === null || step === undefined ? null : { plan, step };
};

export const VOICE_REPEAT: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'voice.repeat',
    area: 'voice',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['riprova', 'ripeti'],
      en: ['try again', 'repeat that'],
    },
    pre: ({ state }) =>
      failedStepOf({ plan: state.voicePlan }) === null ? { reason: NOTHING } : null,
    describe: () => 'Try the failed step again',
    run: async ({ env }) => {
      const state = env.getState();
      const failed = failedStepOf({ plan: state.voicePlan });
      if (failed === null) {
        return { isOk: false, reason: NOTHING };
      }
      await state.retryStep({ planId: failed.plan.id, stepIndex: failed.step.index });
      return { isOk: true, touched: [] };
    },
  },
});
