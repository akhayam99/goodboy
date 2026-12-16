import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import { refetchInbox } from '../../inbox/refetchInbox';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type RecordArg = {
  readonly record: string;
};

const GONE = 'That issue is no longer in the list.';

const NOT_SHOWN = 'Open the task list first, then ask again.';

export const RECORD_REFRESH: AnyVoiceCommand = commandFromStoreWrite<RecordArg>({
  command: {
    id: 'record.refresh',
    area: 'tasks',
    page: 'anywhere',
    args: { record: { kind: 'record' } },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['aggiorna questa issue', 'ricarica la issue'],
      en: ['refresh this issue', 'reload the issue'],
      es: ['actualiza la issue'],
      fr: ["actualise l'issue"],
      de: ['aktualisiere das Issue'],
    },
    pre: ({ args, state }) =>
      indexedRecordOf({ state, recordKey: args.record }) === null ? { reason: GONE } : null,
    describe: ({ args, state }) => {
      const indexed = indexedRecordOf({ state, recordKey: args.record });
      return indexed === null ? 'Refresh the issue' : `Refresh ${indexed.record.identifier}`;
    },
    run: async ({ args, env }) => {
      const indexed = indexedRecordOf({ state: env.getState(), recordKey: args.record });
      if (indexed === null) {
        return { isOk: false, reason: GONE };
      }
      const isAsked = refetchInbox({ workspaceId: indexed.workspaceId });
      return isAsked
        ? { isOk: true, touched: [{ kind: 'record', id: args.record }] }
        : { isOk: false, reason: NOT_SHOWN };
    },
  },
});
