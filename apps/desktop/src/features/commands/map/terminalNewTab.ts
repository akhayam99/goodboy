import { openSessionTerminalHere } from '../../terminal/openSessionTerminalHere';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

export const TERMINAL_NEW_TAB: AnyVoiceCommand = commandFromStoreWrite<SessionArg>({
  command: {
    id: 'terminal.newTab',
    area: 'terminal',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['nuova scheda del terminale', 'apri un altro terminale'],
      en: ['new terminal tab', 'open another terminal'],
    },
    pre: () => null,
    describe: ({ args, state }) =>
      `Open a new terminal tab for ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args }) => {
      await openSessionTerminalHere({ sessionId: args.session, isFresh: true });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
