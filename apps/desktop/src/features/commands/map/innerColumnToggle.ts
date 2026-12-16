import { innerColumnStore } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const INNER_COLUMN_TOGGLE: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'innerColumn.toggle',
    area: 'look',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'innerColumn.toggle' },
    restoredText: 'Column restored',
    phrases: {
      it: ['nascondi la colonna interna', 'mostra la colonna interna'],
      en: ['hide the inner column', 'show the inner column'],
    },
    pre: () => null,
    describe: () => 'Show or hide the inner column',
    run: async () => {
      if (!innerColumnStore.toggleCurrent()) {
        return { isOk: false, reason: 'There is no inner column here.' };
      }
      return { isOk: true, touched: [], inverse: { args: {} } };
    },
  },
});
