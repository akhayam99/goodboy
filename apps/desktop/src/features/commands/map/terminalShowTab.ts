import type { TerminalTabId } from '../../../shared/types/terminal';
import { showTerminalTab } from '../../terminal/showTerminalTab';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { terminalTabOf } from './terminalTabOf';

type ShowArgs = {
  readonly tab: TerminalTabId;
};

const GONE = 'That terminal tab is closed.';

export const TERMINAL_SHOW_TAB: AnyVoiceCommand = commandFromStoreWrite<ShowArgs>({
  command: {
    id: 'terminal.showTab',
    area: 'terminal',
    page: 'anywhere',
    args: { tab: { kind: 'terminalTab' } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['mostra il terminale dei test', 'vai al terminale del server'],
      en: ['show the test terminal', 'go to the server terminal'],
      es: ['muestra la terminal de pruebas'],
      fr: ['montre le terminal des tests'],
      de: ['zeige das Test-Terminal'],
    },
    pre: ({ args, state }) =>
      terminalTabOf({ state, tabId: args.tab }) === null ? { reason: GONE } : null,
    describe: ({ args, state }) =>
      `Show the terminal tab ${terminalTabOf({ state, tabId: args.tab })?.label ?? ''}`.trim(),
    run: async ({ args, env }) => {
      const found = terminalTabOf({ state: env.getState(), tabId: args.tab });
      if (found === null) {
        return { isOk: false, reason: GONE };
      }
      showTerminalTab({ tab: found.tab });
      return { isOk: true, touched: [] };
    },
  },
});
