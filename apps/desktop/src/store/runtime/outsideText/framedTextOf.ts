import { ownWordsOf } from '@goodboy/core/ownWordsOf';
import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { pullRequestSentencesOf } from '../../slices/turn/reach/pullRequestSentencesOf';
import { splitOutsideText } from './splitOutsideText';
import type { OutsideText } from './types';

type Params = {
  readonly text: string;
  readonly texts: ReadonlyArray<OutsideText>;
  readonly bareLead?: string;
};

type RefusalParams = {
  readonly text: string;
  readonly isRefused: boolean;
};

const PULL_REQUEST_REFUSAL = 'Do not open a pull request.';

const withRefusal = ({ text, isRefused }: RefusalParams): string =>
  !isRefused || pullRequestSentencesOf({ text }).length > 0
    ? text
    : [text, PULL_REQUEST_REFUSAL].filter((line) => line !== '').join('\n');

export type FramedText = {
  readonly text: string;
  readonly own: string;
};

export const framedTextOf = ({ text, texts, bareLead = '' }: Params): FramedText => {
  const split = splitOutsideText({ text, texts });
  const isRefused = split.isPullRequestRefused;
  const own = withRefusal({ text: ownWordsOf({ text: split.own }), isRefused });
  if (split.quotes.length === 0) {
    return { text, own };
  }
  const lead = withRefusal({ text: split.kept === '' ? bareLead : split.kept, isRefused });
  return {
    text: [
      ...(lead === '' ? [] : [lead]),
      ...split.quotes.map(untrustedBlock),
      ...split.framed,
    ].join('\n\n'),
    own,
  };
};
