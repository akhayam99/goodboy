import { pullRequestSentencesOf } from './pullRequestSentencesOf';

type Params = Readonly<{
  text: string;
}>;

const DRAFT_WORDS = /\b(?:draft|bozza)\b/i;

export const isPullRequestDraftIn = ({ text }: Params): boolean =>
  pullRequestSentencesOf({ text }).some(
    ({ sentence, isRefused }) => !isRefused && DRAFT_WORDS.test(sentence),
  );
