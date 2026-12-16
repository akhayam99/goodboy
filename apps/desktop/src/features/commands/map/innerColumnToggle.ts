import { innerColumnStore } from '@goodboy/ui';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type ModeArgs = {
  readonly mode: string;
};

export const INNER_COLUMN_TOGGLE: AnyVoiceCommand = commandFromStoreWrite<ModeArgs>({
  command: {
    id: 'innerColumn.toggle',
    area: 'look',
    page: 'anywhere',
    args: { mode: { kind: 'choice', choices: ['show', 'hide'] } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'innerColumn.toggle' },
    restoredText: 'Column restored',
    phrases: {
      it: ['nascondi la colonna interna', 'mostra la colonna interna'],
      en: ['hide the inner column', 'show the inner column'],
    },
    pre: () => null,
    describe: ({ args }) =>
      args.mode === 'hide' ? 'Hide the inner column' : 'Show the inner column',
    run: async ({ args }) => {
      const column = innerColumnStore.current();
      if (column === null) {
        return { isOk: false, reason: 'There is no inner column here.' };
      }
      const wasHidden = column.label.startsWith('Show ');
      if (wasHidden === (args.mode === 'hide')) {
        return { isOk: true, touched: [] };
      }
      innerColumnStore.toggleCurrent();
      return { isOk: true, touched: [], inverse: { args: { mode: wasHidden ? 'hide' : 'show' } } };
    },
  },
});
