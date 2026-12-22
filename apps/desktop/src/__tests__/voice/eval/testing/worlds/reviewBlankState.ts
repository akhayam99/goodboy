import type { AppStore } from '../../../../../store/store';

export const REVIEW_BLANK_STATE: Partial<AppStore> = {
  drawer: null,
  mountGithub: {},
  diffComments: {},
  reviewDrafts: {},
  reviewSubmission: {},
  reviewSourceKeys: {},
  sessionOpenQuestions: {},
  sessionResolveQueueItems: {},
  sessionResolveThreads: {},
  sessionResolveAttempts: {},
  sessionResolveCandidates: {},
  sessionResolveSourceSnapshots: {},
  sessionThreadGit: {},
  sessionThreadRechecks: {},
  resolveItemDrafts: {},
  autoTreeViews: {},
  captureEntries: [],
};
