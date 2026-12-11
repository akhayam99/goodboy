import { pullRequestSentencesOf } from './pullRequestSentencesOf';

type Params = Readonly<{
  texts: ReadonlyArray<string>;
}>;

export const pullRequestRequestTextOf = ({ texts }: Params): string =>
  [...texts]
    .reverse()
    .find((text) => pullRequestSentencesOf({ text }).some(({ isDecisive }) => isDecisive)) ?? '';
