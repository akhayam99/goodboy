import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type ModeArgs = {
  readonly mode: string;
};

export const HELP_TOGGLE: AnyVoiceCommand = commandFromStoreWrite<ModeArgs>({
  command: {
    id: 'help.toggle',
    area: 'look',
    page: 'anywhere',
    args: { mode: { kind: 'choice', choices: ['show', 'hide'] } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ["apri l'aiuto", "chiudi l'aiuto"],
      en: ['open the help', 'close the help'],
    },
    pre: () => null,
    describe: ({ args }) => (args.mode === 'hide' ? 'Close the help' : 'Open the help'),
    run: async ({ args, env }) => {
      const state = env.getState();
      if (state.isHelpOpen !== (args.mode === 'show')) {
        state.toggleHelp();
      }
      return { isOk: true, touched: [] };
    },
  },
});
