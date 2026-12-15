import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { voiceStepOf } from './voiceStepOf';

type NoArgs = Record<never, never>;

const NOTHING = 'Nothing is waiting for a yes.';

export const VOICE_CONFIRM: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'voice.confirm',
    area: 'voice',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['sì, conferma', 'ok vai', 'fallo'],
      en: ['yes, confirm', 'go ahead', 'do it'],
    },
    pre: ({ state }) =>
      voiceStepOf({ plan: state.voicePlan, kind: 'confirm' }) === null ? { reason: NOTHING } : null,
    describe: () => 'Confirm',
    run: async ({ env }) => {
      const state = env.getState();
      const found = voiceStepOf({ plan: state.voicePlan, kind: 'confirm' });
      if (found === null) {
        return { isOk: false, reason: NOTHING };
      }
      await state.confirmStep({ planId: found.plan.id, stepIndex: found.step.index });
      return { isOk: true, touched: [] };
    },
  },
});
