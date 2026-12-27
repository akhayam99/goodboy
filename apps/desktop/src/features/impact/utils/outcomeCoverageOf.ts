import type { ModelOutcomes } from '@goodboy/db/model-outcomes';
import { countNoun } from '../../../shared/utils/countNoun';

type Params = {
  readonly outcomes: ModelOutcomes;
};

const movedLineOf = ({ outcomes }: Params): string | null => {
  if (outcomes.movedJobs === 0) {
    return null;
  }
  const verb = outcomes.movedJobs === 1 ? 'is' : 'are';
  return `${countNoun({ count: outcomes.movedJobs, one: 'job' })} moved between models and ${verb} left out.`;
};

const checksLineOf = ({ outcomes }: Params): string | null =>
  outcomes.jobs === 0
    ? null
    : `Checks count for ${outcomes.checkedJobs} of ${countNoun({ count: outcomes.jobs, one: 'job' })}.`;

const setupLineOf = ({ outcomes }: Params): string | null =>
  outcomes.jobs === 0 || outcomes.verdictJobs > 0
    ? null
    : 'Tick scripts as Auto checks in the project settings to measure this.';

export const outcomeCoverageOf = ({ outcomes }: Params): string =>
  [checksLineOf({ outcomes }), setupLineOf({ outcomes }), movedLineOf({ outcomes })]
    .filter((line) => line !== null)
    .join(' ');
