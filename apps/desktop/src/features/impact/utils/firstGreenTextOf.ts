import type { TurnRoleEntry } from '@goodboy/db';
import type { ModelOutcomeRow } from '@goodboy/db/model-outcomes';
import { countNoun } from '../../../shared/utils/countNoun';
import { UNKNOWN_VALUE } from '../../../shared/utils/unknownValue';

type Params = {
  readonly outcomes: ReadonlyArray<ModelOutcomeRow>;
  readonly model: Pick<TurnRoleEntry['models'][number], 'provider' | 'model'>;
};

export const firstGreenTextOf = ({ outcomes, model }: Params): string => {
  const row = outcomes.find(
    (outcome) => outcome.provider === model.provider && outcome.model === model.model,
  );
  return row === undefined
    ? UNKNOWN_VALUE
    : `${row.firstGreenJobs} of ${countNoun({ count: row.checkedJobs, one: 'job' })}`;
};
