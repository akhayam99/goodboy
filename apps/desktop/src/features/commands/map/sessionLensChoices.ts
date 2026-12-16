import type { LensKind } from '../../../store/slices/session-view/types';

export type LensChoice = {
  readonly choice: string;
  readonly label: string;
  readonly lens: LensKind | null;
  readonly isExplore: boolean;
  readonly hasNoKey: boolean;
};

export const LENS_CHOICES: ReadonlyArray<LensChoice> = [
  { choice: 'overview', label: 'the overview', lens: null, isExplore: false, hasNoKey: false },
  { choice: 'runs', label: 'the runs', lens: 'workflows', isExplore: false, hasNoKey: false },
  { choice: 'artifacts', label: 'the plans', lens: 'plans', isExplore: false, hasNoKey: false },
  { choice: 'context', label: 'the context', lens: 'context', isExplore: false, hasNoKey: false },
  { choice: 'changes', label: 'the changes', lens: 'files', isExplore: false, hasNoKey: false },
  { choice: 'explore', label: 'all the files', lens: 'files', isExplore: true, hasNoKey: false },
  { choice: 'review', label: 'the review', lens: 'review', isExplore: false, hasNoKey: false },
  {
    choice: 'pullRequest',
    label: 'the pull request',
    lens: 'pr',
    isExplore: false,
    hasNoKey: false,
  },
  { choice: 'activity', label: 'the activity', lens: 'activity', isExplore: false, hasNoKey: true },
];
