import type { SessionId } from '@goodboy/types';
import { openSessionTerminalHere } from '../../terminal/openSessionTerminalHere';
import { openWorkspaceTerminal } from '../../terminal/openWorkspaceTerminal';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';

type OpenArgs = {
  readonly session?: SessionId;
};

export const TERMINAL_OPEN: AnyVoiceCommand = commandFromStoreWrite<OpenArgs>({
  command: {
    id: 'terminal.open',
    area: 'terminal',
    page: 'anywhere',
    args: { session: { kind: 'session', isOptional: true, isScreenDefault: true } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['apri il terminale', 'apri il terminale della sessione'],
      en: ['open the terminal', 'open a terminal here'],
    },
    pre: ({ args, state }) =>
      args.session === undefined && state.currentWorkspaceId === null
        ? { reason: 'Open a workspace first.' }
        : null,
    describe: ({ args, state }) =>
      args.session === undefined
        ? 'Open a workspace terminal'
        : `Open a terminal for ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      if (args.session !== undefined) {
        await openSessionTerminalHere({ sessionId: args.session, isFresh: false });
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      }
      const workspaceId = env.getState().currentWorkspaceId;
      if (workspaceId === null) {
        return { isOk: false, reason: 'Open a workspace first.' };
      }
      await openWorkspaceTerminal({ workspaceId, isFresh: false });
      return { isOk: true, touched: [] };
    },
  },
});
