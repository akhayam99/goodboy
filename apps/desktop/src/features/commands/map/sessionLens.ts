import { lensPlace } from '../../../store/slices/navigation/canonicalLocation';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { LENS_CHOICES } from './sessionLensChoices';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type LensArgs = SessionArg & {
  readonly lens: string;
};

type ChoiceParams = {
  readonly choice: string;
};

const lensOf = ({ choice }: ChoiceParams) =>
  LENS_CHOICES.find((candidate) => candidate.choice === choice);

export const SESSION_LENS: AnyVoiceCommand = commandFromStoreWrite<LensArgs>({
  command: {
    id: 'session.lens',
    area: 'navigation',
    page: 'anywhere',
    args: {
      session: { kind: 'session' },
      lens: { kind: 'choice', choices: LENS_CHOICES.map(({ choice }) => choice) },
    },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['mostrami le modifiche', 'apri la scheda review', 'vai al contesto'],
      en: ['show me the changes', 'open the review tab', 'go to the context tab'],
    },
    pre: ({ args, state }) =>
      lensOf({ choice: args.lens }) === undefined ||
      sessionLabelOf({ state, sessionId: args.session }) === args.session
        ? { reason: "That tab isn't available." }
        : null,
    describe: ({ args, state }) =>
      `Open ${args.lens} of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      const found = lensOf({ choice: args.lens });
      if (found === undefined) {
        return { isOk: false, reason: "That tab isn't available." };
      }
      const state = env.getState();
      state.navigate({ to: lensPlace({ state, sessionId: args.session, lens: found.lens }) });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
