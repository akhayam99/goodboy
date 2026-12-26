import type { ResultPullRequest } from '@goodboy/core/auto';
import { STORY_PLAN } from './storyContent';
import { storyMountIdOf } from './storyMountIdOf';

type Params = {
  readonly grantId: string;
};

export const storyPullRequestOf = ({ grantId }: Params): ResultPullRequest => ({
  state: 'awaiting_confirm',
  mountId: storyMountIdOf({ name: 'payments-api' }),
  grantId,
  textVersion: 'demo-story-pull-request',
  title: STORY_PLAN.title,
  body: 'A retry finds the event id of the first credit and stops there.',
  number: null,
  url: null,
  message: null,
  startedAt: null,
});
