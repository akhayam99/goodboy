import type { SessionId } from '@goodboy/types';
import { sessionPlace } from '../../../store';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';
import { sessionStepTargetOf } from './sessionStepTargetOf';

type StepArgs = {
  readonly session?: SessionId;
};

type Params = {
  readonly id: 'session.next' | 'session.prev';
  readonly delta: number;
  readonly word: string;
  readonly phrases: CommandPhrases;
};

export const sessionStepCommand = ({ id, delta, word, phrases }: Params): AnyVoiceCommand => {
  const none = `There is no ${word} session.`;
  return commandFromStoreWrite<StepArgs>({
    command: {
      id,
      area: 'navigation',
      page: 'anywhere',
      args: { session: { kind: 'session', isOptional: true, isScreenDefault: true } },
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      pre: ({ args, state }) =>
        sessionStepTargetOf({ state, from: args.session, delta }) === null
          ? { reason: none }
          : null,
      describe: ({ args, state }) => {
        const target = sessionStepTargetOf({ state, from: args.session, delta });
        return target === null
          ? `Open the ${word} session`
          : `Open the ${word} session, ${sessionLabelOf({ state, sessionId: target })}`;
      },
      run: async ({ args, env }) => {
        const state = env.getState();
        const target = sessionStepTargetOf({ state, from: args.session, delta });
        if (target === null) {
          return { isOk: false, reason: none };
        }
        state.navigate({ to: sessionPlace({ sessionId: target }) });
        return { isOk: true, touched: [{ kind: 'session', id: target }] };
      },
    },
  });
};
