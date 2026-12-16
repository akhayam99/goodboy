import { OPEN_RECORD_TARGETS } from '../../actions/openRecordTargetMap';
import type { RecordActionTarget } from '../../actions/types';
import type { RecordVerb } from '../../../shared/components/StudioDetail/RecordActions/types';
import { wordsOf } from '../resolve/wordsOf';

type Params = {
  readonly spoken: string;
};

type TargetParams = {
  readonly target: RecordActionTarget;
};

export type OpenRecordVerb = {
  readonly target: RecordActionTarget;
  readonly verb: RecordVerb;
  readonly actionId: string;
};

const MIN_WORD = 3;

const verbsOf = ({ target }: TargetParams): ReadonlyArray<RecordVerb> => [
  ...target.facts.verbs,
  ...target.facts.sessionVerbs,
  ...target.facts.destructive,
];

export const openRecordVerbOf = ({ spoken }: Params): OpenRecordVerb | null => {
  const targets = [...OPEN_RECORD_TARGETS.values()].map((read) => read());
  const only = targets.length === 1 ? targets[0] : undefined;
  if (only === undefined) {
    return null;
  }
  const said = new Set(wordsOf({ text: spoken }));
  const matched = verbsOf({ target: only }).filter((candidate) =>
    wordsOf({ text: candidate.label }).some((word) => word.length >= MIN_WORD && said.has(word)),
  );
  const verb = matched.length === 1 ? matched[0] : undefined;
  return verb === undefined ? null : { target: only, verb, actionId: `record.verb.${verb.key}` };
};
