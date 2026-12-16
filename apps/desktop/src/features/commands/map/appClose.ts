import { closeCurrentLevel } from '../../../app/hooks/useAppShortcuts/closeCurrentLevel';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const APP_CLOSE: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'app.close',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['chiudi quello davanti', 'chiudi il pannello davanti'],
      en: ['close what is in front', 'close the front panel'],
      es: ['cierra lo de delante'],
      fr: ['ferme ce qui est devant'],
      de: ['schließ das vordere Fenster'],
    },
    pre: () => null,
    describe: () => 'Close what is in front',
    run: async () => {
      closeCurrentLevel({});
      return { isOk: true, touched: [] };
    },
  },
});
