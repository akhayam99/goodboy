import type { FirstCommitPlan } from '@goodboy/types';

export type PublishPlan = FirstCommitPlan &
  Readonly<{
    listId: string;
    settledCommit: string | null;
  }>;
