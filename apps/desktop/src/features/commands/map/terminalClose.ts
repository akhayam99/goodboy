import { hideTerminalDock } from '../../terminal/hideTerminalDock';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const TERMINAL_CLOSE: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'terminal.close',
    area: 'terminal',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['chiudi il terminale', 'nascondi il terminale'],
      en: ['close the terminal', 'hide the terminal'],
    },
    pre: ({ state }) =>
      selectGridTool({ state, kind: 'terminal' }) === null
        ? { reason: "The terminal isn't open." }
        : null,
    describe: () => 'Close the terminal panel',
    run: async () => {
      hideTerminalDock();
      return { isOk: true, touched: [{ kind: 'setting', id: 'terminal' }] };
    },
  },
});
