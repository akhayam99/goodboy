import type { LensKind } from '../../../store/slices/session-view/types';

export type LensChoice = {
  readonly choice: string;
  readonly lens: LensKind | null;
};

export const LENS_CHOICES: ReadonlyArray<LensChoice> = [
  { choice: 'overview', lens: null },
  { choice: 'runs', lens: 'workflows' },
  { choice: 'artifacts', lens: 'plans' },
  { choice: 'context', lens: 'context' },
  { choice: 'changes', lens: 'files' },
  { choice: 'review', lens: 'review' },
  { choice: 'pullRequest', lens: 'pr' },
  { choice: 'activity', lens: 'activity' },
];
