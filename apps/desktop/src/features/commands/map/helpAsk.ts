import { selectColumnPlace } from '../../../shared/navigation/selectColumnPlace';
import { answerTargetsOf } from '../answers/answerTargetsOf';
import { helpAnswerOf } from '../answers/helpAnswerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<string, never>;

export const HELP_ASK: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'help.ask',
    area: 'questions',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['cosa posso dire qui', 'cosa posso dire in questa pagina', 'che comandi ci sono qui'],
      en: ['what can I say here', 'what can I say on this page', 'which commands work here'],
    },
    pre: () => null,
    describe: () => 'What you can say here',
    run: async ({ env }) => {
      const { COMMAND_MAP } = await import('./commandMap');
      const state = env.getState();
      const found = helpAnswerOf({
        commands: COMMAND_MAP,
        place: selectColumnPlace({ state }),
        hasSession: state.currentSessionId !== null,
        now: Date.now(),
      });
      return {
        isOk: true,
        touched: answerTargetsOf({ answer: found, isPrimaryOnly: true }),
        answer: found,
      };
    },
  },
});
