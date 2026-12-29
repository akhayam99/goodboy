import { firstLineOf } from '../../../shared/utils/firstLineOf';

type Params = {
  readonly goal: string;
  readonly goalSeed: string;
  readonly seedTitle: string | null;
};

export const seededTitleOf = ({ goal, goalSeed, seedTitle }: Params): string | null => {
  if (seedTitle === null) {
    return null;
  }
  const first = firstLineOf({ text: goal });
  const isFromSeed = goalSeed.split('\n').some((line) => line.trim() === first);
  return first === null || isFromSeed ? seedTitle : first;
};
