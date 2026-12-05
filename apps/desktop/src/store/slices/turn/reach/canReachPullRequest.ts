import type { MergeReach } from '@goodboy/core/auto';

type Params = Readonly<{
  goal: string;
  content: string;
  guidance: string | null;
  merging: MergeReach;
}>;

type TextParams = Readonly<{
  text: string;
}>;

const PULL_REQUEST_WORDS = /\b(?:pull[ -]requests?|merge requests?|prs?)\b/i;

const REFUSAL_WORDS = /\b(?:no|not|never|without|don't|dont|do not|skip)\b/i;

const SENTENCE_BREAKS = /[.!?;\n]/;

const isReachedIn = ({ text }: TextParams): boolean =>
  text
    .split(SENTENCE_BREAKS)
    .some((sentence) => PULL_REQUEST_WORDS.test(sentence) && !REFUSAL_WORDS.test(sentence));

export const canReachPullRequest = ({ goal, content, guidance, merging }: Params): boolean =>
  merging === 'green' ||
  isReachedIn({ text: goal }) ||
  isReachedIn({ text: content }) ||
  isReachedIn({ text: guidance ?? '' });
