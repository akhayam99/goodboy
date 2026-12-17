import type { TerminalTabId } from '../../../shared/types/terminal';
import type { TerminalPanelSide } from '../../../store/slices/drawer/state';
import { moveTerminalShell } from '../../terminal/shellDrag/moveTerminalShell';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { terminalSplitTargetOf } from './terminalSplitTargetOf';

type SplitArgs = {
  readonly tab: TerminalTabId;
};

type Params = {
  readonly id: string;
  readonly side: TerminalPanelSide;
  readonly phrases: CommandPhrases;
};

const FAILED = "Couldn't split the terminal.";

export const terminalSplitCommandOf = ({ id, side, phrases }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<SplitArgs>({
    command: {
      id,
      area: 'terminal',
      page: 'anywhere',
      args: { tab: { kind: 'terminalTab', isScreenDefault: true } },
      effect: 'write',
      risk: 'act',
      undo: 'none',
      verb: 'Split',
      phrases,
      pre: ({ args, state }) => {
        const target = terminalSplitTargetOf({ state, tabId: args.tab });
        return target.isReady ? null : { reason: target.reason };
      },
      describe: ({ args, state }) => {
        const target = terminalSplitTargetOf({ state, tabId: args.tab });
        return target.isReady
          ? `Split the shell ${target.label} ${side}`
          : `Split the focused shell ${side}`;
      },
      run: async ({ args, env }) => {
        const target = terminalSplitTargetOf({ state: env.getState(), tabId: args.tab });
        if (!target.isReady) {
          return { isOk: false, reason: target.reason };
        }
        const isMoved = await moveTerminalShell({
          tab: target.tab,
          from: target.panelKey,
          move: { kind: 'split', side },
          known: target.known,
        });
        return isMoved ? { isOk: true, touched: [] } : { isOk: false, reason: FAILED };
      },
    },
  });
