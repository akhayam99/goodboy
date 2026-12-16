import { currentStack } from '../../../store/slices/navigation/currentStack';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const NAV_FORWARD: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'nav.forward',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['vai avanti', 'avanti'],
      en: ['go forward', 'forward'],
    },
    pre: ({ state }) => {
      const stack = currentStack(state);
      return stack.index < stack.entries.length - 1
        ? null
        : { reason: 'There is nothing to go forward to.' };
    },
    describe: () => 'Go forward',
    run: async ({ env }) => {
      env.getState().forward();
      return { isOk: true, touched: [] };
    },
  },
});
