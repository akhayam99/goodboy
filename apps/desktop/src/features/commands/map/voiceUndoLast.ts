import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

const NOTHING = 'There is nothing to undo.';

export const VOICE_UNDO_LAST: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'voice.undoLast',
    area: 'voice',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['annulla quello che hai fatto', 'torna come prima'],
      en: ['undo that', 'put it back'],
    },
    pre: ({ state }) =>
      state.voiceHistory.some((entry) => entry.status === 'done' && entry.undoId !== null)
        ? null
        : { reason: NOTHING },
    describe: () => 'Undo the last thing',
    run: async ({ env }) => {
      const state = env.getState();
      const entry = state.voiceHistory.find(
        (candidate) => candidate.status === 'done' && candidate.undoId !== null,
      );
      if (entry === undefined) {
        return { isOk: false, reason: NOTHING };
      }
      const isUndone = await state.undoHistoryEntry({ entryId: entry.id });
      return isUndone
        ? { isOk: true, touched: [] }
        : { isOk: false, reason: "It can't be undone now." };
    },
  },
});
