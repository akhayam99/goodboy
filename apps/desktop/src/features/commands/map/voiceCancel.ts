import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

const NOTHING = 'There is nothing to cancel.';

export const VOICE_CANCEL: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'voice.cancel',
    area: 'voice',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['stop, annulla', 'lascia stare', 'no, annulla'],
      en: ['cancel that', 'never mind', 'stop'],
    },
    pre: ({ state }) =>
      state.voicePlan === null || state.voicePlan.status === 'cancelled'
        ? { reason: NOTHING }
        : null,
    describe: () => 'Cancel',
    run: async ({ env }) => {
      const state = env.getState();
      const plan = state.voicePlan;
      if (plan === null) {
        return { isOk: false, reason: NOTHING };
      }
      state.cancelPlan({ planId: plan.id });
      return { isOk: true, touched: [] };
    },
  },
});
