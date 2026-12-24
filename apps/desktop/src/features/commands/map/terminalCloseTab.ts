import { frontTerminalOf } from '../../terminal/frontTerminalOf';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { forgetTerminalCommand } from '../../terminal/commandTracker';
import { hideTerminalDock } from '../../terminal/hideTerminalDock';
import { showTerminalTab } from '../../terminal/showTerminalTab';
import { terminalOwnerKey } from '../../../store/slices/terminal/terminalOwner';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { terminalTabOf } from './terminalTabOf';

type CloseArgs = {
  readonly tab: TerminalTabId;
};

const GONE = 'That terminal tab is already closed.';

export const TERMINAL_CLOSE_TAB: AnyVoiceCommand = commandFromStoreWrite<CloseArgs>({
  command: {
    id: 'terminal.closeTab',
    area: 'terminal',
    page: 'anywhere',
    args: { tab: { kind: 'terminalTab', isScreenDefault: true } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    verb: 'Close',
    phrases: {
      it: ['chiudi questo terminale', 'chiudi il terminale dei test'],
      en: ['close this terminal tab', 'close the test terminal'],
      es: ['cierra esta terminal'],
      fr: ['ferme ce terminal'],
      de: ['schließe dieses Terminal'],
    },
    pre: ({ args, state }) =>
      terminalTabOf({ state, tabId: args.tab }) === null ? { reason: GONE } : null,
    confirmNow: ({ args, state }) => {
      const found = terminalTabOf({ state, tabId: args.tab });
      if (found === null || found.tab.status === 'exited') {
        return null;
      }
      return {
        text: `Close the terminal tab ${found.label} and stop what runs in it`,
        verb: 'Close',
      };
    },
    describe: ({ args, state }) =>
      `Close the terminal tab ${terminalTabOf({ state, tabId: args.tab })?.label ?? ''}`.trim(),
    run: async ({ args, env }) => {
      const found = terminalTabOf({ state: env.getState(), tabId: args.tab });
      if (found === null) {
        return { isOk: false, reason: GONE };
      }
      const { tab } = found;
      const before = env.getState();
      const wasShown =
        frontTerminalOf({ state: before, workspaceId: before.currentWorkspaceId })?.tab.id ===
        tab.id;
      forgetTerminalCommand({ terminalId: tab.id });
      env.getState().closeTerminalTab({ owner: tab.owner, tabId: tab.id });
      if (!wasShown) {
        return { isOk: true, touched: [] };
      }
      const state = env.getState();
      const key = terminalOwnerKey({ owner: tab.owner });
      const nextId = state.activeTerminalTab[key] ?? null;
      const next = nextId === null ? null : terminalTabOf({ state, tabId: nextId });
      if (next === null) {
        hideTerminalDock();
        return { isOk: true, touched: [] };
      }
      showTerminalTab({ tab: next.tab });
      return { isOk: true, touched: [] };
    },
  },
});
