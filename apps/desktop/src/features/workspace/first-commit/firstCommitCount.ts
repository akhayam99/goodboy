import type { FirstCommitPlan } from '@goodboy/types';
import { isEntryGoing } from './isEntryGoing';

type Params = {
  readonly plan: FirstCommitPlan;
  readonly included: ReadonlyArray<string>;
  readonly leftOut?: ReadonlyArray<string>;
};

const GOODBOY_IGNORE_FILE = '.gitignore';

export const firstCommitCount = ({ plan, included, leftOut }: Params): number => {
  const going = plan.entries.filter((entry) => isEntryGoing({ entry, included, leftOut }));
  const isOnlyIgnoreFile = going.every((entry) => entry.key === GOODBOY_IGNORE_FILE);
  return isOnlyIgnoreFile && plan.start !== 'changes'
    ? 0
    : going.reduce((total, entry) => total + entry.files, 0);
};
