import { UNTITLED_BASE } from '../../../shared/utils/sessionTitle';
import { firstTaskIdentifier } from './firstTaskIdentifier';
import { goalWithoutTask } from './goalWithoutTask';

type Params = {
  readonly goal: string;
  readonly taskIdentifiers?: ReadonlyArray<string>;
};

export const branchGoalText = ({ goal, taskIdentifiers = [] }: Params): string => {
  const identifier = firstTaskIdentifier({ taskIdentifiers });
  if (identifier !== undefined) {
    return goalWithoutTask({ goal, identifier }).trim();
  }
  const trimmedGoal = goal.trim();
  return trimmedGoal === UNTITLED_BASE ? '' : trimmedGoal;
};
