import { openSessionTerminalHere } from '../../terminal/openSessionTerminalHere';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

export const TERMINAL_OPEN: AnyVoiceCommand = commandFromStoreWrite<SessionArg>({
  command: {
    id: 'terminal.open',
    area: 'terminal',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['apri il terminale', 'apri il terminale della sessione'],
      en: ['open the terminal', 'open a terminal here'],
    },
    pre: () => null,
    describe: ({ args, state }) =>
      `Open a terminal for ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args }) => {
      await openSessionTerminalHere({ sessionId: args.session, isFresh: false });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
