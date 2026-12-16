import { dispatchWindowEvent } from '../../../shared/lib/dispatchWindowEvent';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

export const MENU_RELOAD_APP: AnyVoiceCommand = commandFromStoreWrite({
  command: {
    id: 'menu.reloadApp',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Reload',
    phrases: {
      it: ["ricarica l'app", 'riavvia la finestra di Goodboy'],
      en: ['reload the app', 'reload Goodboy'],
      es: ['recarga la app'],
      fr: ["recharge l'app"],
      de: ['lade die app neu'],
    },
    pre: () => null,
    describe: () => 'Reload Goodboy (unsent drafts are lost)',
    run: async () => {
      dispatchWindowEvent({ name: 'goodboy:reload-app' });
      return { isOk: true, touched: [] };
    },
  },
});
