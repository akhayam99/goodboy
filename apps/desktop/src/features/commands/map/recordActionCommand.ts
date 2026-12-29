import { maskKnownSecrets } from '../../../shared/utils/maskKnownSecrets';
import { RECORD_KIND } from '../../actions/kinds/record';
import { indexedRecordOf } from '../../inbox/indexedRecordOf';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { recordTargetOf } from './recordTargetOf';

type RecordArg = {
  readonly record: string;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly phrases: CommandPhrases;
  readonly unchanged: string;
};

export const recordActionCommand = ({
  actionId,
  verb,
  phrases,
  unchanged,
}: Params): AnyVoiceCommand =>
  commandFromAction<RecordArg>({
    actions: RECORD_KIND.actions,
    actionId,
    area: 'tasks',
    page: 'anywhere',
    args: { record: { kind: 'record' } },
    effect: 'navigate',
    undo: 'none',
    phrases,
    target: ({ args, state }) => recordTargetOf({ state, recordKey: args.record }),
    describe: ({ args, state }) => {
      const indexed = indexedRecordOf({ state, recordKey: args.record });
      return indexed === null
        ? `${verb} the issue`
        : `${verb} ${indexed.record.identifier} ${maskKnownSecrets({ text: indexed.record.title })}`;
    },
    touched: ({ args }) => [{ kind: 'record', id: args.record }],
    unchanged,
  });
