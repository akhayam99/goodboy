import { pullRequestSentencesOf } from './pullRequestSentencesOf';

type Params = Readonly<{
  texts: ReadonlyArray<string>;
}>;

export const pullRequestRequestTextOf = ({ texts }: Params): string =>
  [...texts]
    .reverse()
    .flatMap((text) => [...pullRequestSentencesOf({ text })].reverse())
    .find(({ isDecisive }) => isDecisive)?.sentence ?? '';
