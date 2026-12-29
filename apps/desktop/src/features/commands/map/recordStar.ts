import { maskKnownSecrets } from '../../../shared/utils/maskKnownSecrets';
import { starIdentityOf } from '../../integrations/starred/starredIssueOf';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { recordStarredOf } from './recordStarredOf';

type RecordArg = {
  readonly record: string;
};

const GONE = 'That issue is no longer in the list.';

const NO_STAR = "That item can't be starred.";

export const RECORD_STAR: AnyVoiceCommand = commandFromStoreWrite<RecordArg>({
  command: {
    id: 'record.star',
    area: 'tasks',
    page: 'anywhere',
    args: { record: { kind: 'record' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'record.star' },
    restoredText: 'Star restored',
    phrases: {
      it: ['metti la stella a questa issue', 'aggiungi ai preferiti la issue'],
      en: ['star this issue', 'star the issue'],
      es: ['marca con estrella la issue'],
      fr: ["mets une étoile sur l'issue"],
      de: ['markiere das Issue mit Stern'],
    },
    pre: ({ args, state }) => {
      const indexed = indexedRecordOf({ state, recordKey: args.record });
      if (indexed === null) {
        return { reason: GONE };
      }
      return recordStarredOf({ state, ...indexed }) === null ? { reason: NO_STAR } : null;
    },
    describe: ({ args, state }) => {
      const indexed = indexedRecordOf({ state, recordKey: args.record });
      if (indexed === null) {
        return 'Star the issue';
      }
      const isStarred = recordStarredOf({ state, ...indexed }) === true;
      const title = maskKnownSecrets({ text: indexed.record.title });
      return `${isStarred ? 'Unstar' : 'Star'} ${indexed.record.identifier} ${title}`;
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const indexed = indexedRecordOf({ state, recordKey: args.record });
      if (indexed === null) {
        return { isOk: false, reason: GONE };
      }
      const identity = starIdentityOf(indexed.record);
      const isStarred = recordStarredOf({ state, ...indexed });
      if (identity === null || isStarred === null) {
        return { isOk: false, reason: NO_STAR };
      }
      try {
        if (isStarred) {
          await state.unstarIssue({
            workspaceId: indexed.workspaceId,
            provider: identity.provider,
            externalId: identity.externalId,
          });
        }
        if (!isStarred) {
          await state.starIssueRecord({ workspaceId: indexed.workspaceId, record: indexed.record });
        }
      } catch (error) {
        return {
          isOk: false,
          reason: error instanceof Error ? error.message : 'The star did not change.',
        };
      }
      return {
        isOk: true,
        touched: [{ kind: 'record', id: args.record }],
        inverse: { args: { record: args.record } },
      };
    },
  },
});
