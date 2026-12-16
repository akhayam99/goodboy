import { currentStack } from '../../../store/slices/navigation/currentStack';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const NAV_BACK: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'nav.back',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ["torna dov'ero", 'torna indietro', 'indietro'],
      en: ['go back', 'back'],
    },
    pre: ({ state }) =>
      currentStack(state).index > 0 ? null : { reason: 'There is nothing to go back to.' },
    describe: () => 'Go back',
    run: async ({ env }) => {
      env.getState().back();
      return { isOk: true, touched: [] };
    },
  },
});
