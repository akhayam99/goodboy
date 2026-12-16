import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const HELP_TOGGLE: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'help.toggle',
    area: 'look',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ["apri l'aiuto", "chiudi l'aiuto"],
      en: ['open the help', 'close the help'],
    },
    pre: () => null,
    describe: () => 'Show or hide the help',
    run: async ({ env }) => {
      env.getState().toggleHelp();
      return { isOk: true, touched: [] };
    },
  },
});
