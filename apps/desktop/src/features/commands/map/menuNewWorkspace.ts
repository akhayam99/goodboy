import { openNewWorkspace } from '../../workspace/openNewWorkspace';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

export const MENU_NEW_WORKSPACE: AnyVoiceCommand = commandFromStoreWrite({
  command: {
    id: 'menu.newWorkspace',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['crea un nuovo workspace', 'aggiungi un workspace'],
      en: ['create a new workspace', 'add a workspace'],
      es: ['crea un workspace nuevo'],
      fr: ['crée un nouveau workspace'],
      de: ['erstelle einen neuen workspace'],
    },
    pre: () => null,
    describe: () => 'Open the new workspace form',
    run: async () => {
      openNewWorkspace();
      return { isOk: true, touched: [] };
    },
  },
});
