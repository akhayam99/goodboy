import type { TerminalTabId } from '../../../shared/types/terminal';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { terminalTabOf } from './terminalTabOf';

type RenameArgs = {
  readonly tab: TerminalTabId;
  readonly title: string;
};

const GONE = 'That terminal tab is closed.';

export const TERMINAL_RENAME_TAB: AnyVoiceCommand = commandFromStoreWrite<RenameArgs>({
  command: {
    id: 'terminal.renameTab',
    area: 'terminal',
    page: 'anywhere',
    args: { tab: { kind: 'terminalTab', isScreenDefault: true }, title: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'terminal.renameTab' },
    restoredText: 'Terminal name restored',
    phrases: {
      it: ['rinomina questo terminale in server', 'chiama il terminale test'],
      en: ['rename this terminal to server', 'call this terminal tests'],
      es: ['renombra esta terminal a servidor'],
      fr: ['renomme ce terminal en serveur'],
      de: ['benenne dieses Terminal in Server um'],
    },
    pre: ({ args, state }) => {
      if (terminalTabOf({ state, tabId: args.tab }) === null) {
        return { reason: GONE };
      }
      return args.title.trim() === '' ? { reason: 'Say the new name.' } : null;
    },
    describe: ({ args, state }) =>
      `Rename the terminal tab ${terminalTabOf({ state, tabId: args.tab })?.label ?? ''} to ${args.title.trim()}`,
    run: async ({ args, env }) => {
      const found = terminalTabOf({ state: env.getState(), tabId: args.tab });
      if (found === null) {
        return { isOk: false, reason: GONE };
      }
      try {
        await env
          .getState()
          .renameTerminalTab({ owner: found.tab.owner, tabId: found.tab.id, title: args.title });
      } catch (error) {
        return {
          isOk: false,
          reason: error instanceof Error ? error.message : 'The terminal kept its name.',
        };
      }
      return {
        isOk: true,
        touched: [],
        inverse: { args: { tab: found.tab.id, title: found.label } },
      };
    },
  },
});
