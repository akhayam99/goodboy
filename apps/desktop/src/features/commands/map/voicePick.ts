import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { voiceStepOf } from './voiceStepOf';

type PickArgs = {
  readonly index: number;
};

const NOTHING = 'Nothing is waiting for a choice.';

export const VOICE_PICK: AnyVoiceCommand = commandFromStoreWrite<PickArgs>({
  command: {
    id: 'voice.pick',
    area: 'voice',
    page: 'anywhere',
    args: { index: { kind: 'number' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['il secondo', 'la prima', 'numero tre'],
      en: ['the second one', 'the first', 'number three'],
    },
    pre: ({ args, state }) => {
      const found = voiceStepOf({ plan: state.voicePlan, kind: 'clarify' });
      if (found === null) {
        return { reason: NOTHING };
      }
      const pending = found.step.pending;
      return pending?.kind === 'clarify' && pending.candidates[args.index - 1] !== undefined
        ? null
        : { reason: "That choice isn't on the list." };
    },
    describe: ({ args }) => `Pick number ${args.index}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const found = voiceStepOf({ plan: state.voicePlan, kind: 'clarify' });
      if (found === null) {
        return { isOk: false, reason: NOTHING };
      }
      await state.pickCandidate({
        planId: found.plan.id,
        stepIndex: found.step.index,
        candidateIndex: args.index - 1,
      });
      return { isOk: true, touched: [] };
    },
  },
});
