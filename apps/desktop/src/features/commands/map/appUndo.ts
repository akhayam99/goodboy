import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const APP_UNDO: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'app.undo',
    area: 'voice',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ["annulla l'ultima modifica dell'app"],
      en: ['undo the last change in the app'],
      es: ['deshaz el último cambio de la app'],
      fr: ["annule la dernière modification de l'app"],
      de: ['mach die letzte Änderung in der App rückgängig'],
    },
    pre: ({ state }) =>
      state.undoStack.length > 0 ? null : { reason: 'There is nothing to undo.' },
    describe: () => 'Undo the last change in the app',
    run: async ({ env }) => {
      const id = env.getState().undoStack.at(-1)?.id;
      if (id === undefined) {
        return { isOk: false, reason: 'There is nothing to undo.' };
      }
      const isUndone = await env.getState().undoLastOperation({ id });
      return isUndone
        ? { isOk: true, touched: [] }
        : { isOk: false, reason: 'That change can no longer be undone.' };
    },
  },
});
