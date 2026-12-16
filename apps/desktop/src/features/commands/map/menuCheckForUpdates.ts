import { checkForUpdatesNow } from '../../updater/checkForUpdatesNow';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

export const MENU_CHECK_FOR_UPDATES: AnyVoiceCommand = commandFromStoreWrite({
  command: {
    id: 'menu.checkForUpdates',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['cerca aggiornamenti', "controlla se c'è una nuova versione"],
      en: ['check for updates', 'look for a new version'],
      es: ['busca actualizaciones'],
      fr: ['cherche des mises à jour'],
      de: ['suche nach updates'],
    },
    pre: () => null,
    describe: () => 'Check for updates',
    run: async () => {
      checkForUpdatesNow();
      return { isOk: true, touched: [] };
    },
  },
});
