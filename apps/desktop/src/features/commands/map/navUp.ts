import { goUp } from '../../../app/hooks/useAppShortcuts/goUp';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const NAV_UP: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'nav.up',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['sali di un livello', 'torna alla pagina sopra'],
      en: ['go up a level', 'go to the parent page'],
    },
    pre: () => null,
    describe: () => 'Go up a level',
    run: async () => {
      goUp({});
      return { isOk: true, touched: [] };
    },
  },
});
