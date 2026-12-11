import type { MergeReach } from '@goodboy/core/auto';
import { pullRequestSentencesOf } from './pullRequestSentencesOf';

type Params = Readonly<{
  goal: string;
  content: string;
  guidance: string | null;
  merging: MergeReach;
}>;

type TextParams = Readonly<{
  text: string;
}>;

const isReachedIn = ({ text }: TextParams): boolean =>
  pullRequestSentencesOf({ text }).some(({ isRefused }) => !isRefused);

export const canReachPullRequest = ({ goal, content, guidance, merging }: Params): boolean =>
  merging === 'green' ||
  isReachedIn({ text: goal }) ||
  isReachedIn({ text: content }) ||
  isReachedIn({ text: guidance ?? '' });
