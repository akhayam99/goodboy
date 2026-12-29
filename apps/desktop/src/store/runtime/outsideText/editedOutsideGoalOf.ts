import { framedTextOf } from './framedTextOf';
import { sentencesOf } from './sentencesOf';
import type { OutsideGoal } from './types';

type Params = {
  readonly outside: OutsideGoal | null;
  readonly previous: string;
  readonly next: string;
  readonly hasLinkedTask: boolean;
};

export const editedOutsideGoalOf = ({
  outside,
  previous,
  next,
  hasLinkedTask,
}: Params): OutsideGoal => {
  const texts = outside?.texts ?? [];
  if (outside === null && !hasLinkedTask) {
    return { own: framedTextOf({ text: next, texts }).own, texts };
  }
  const ownSentences = new Set(
    sentencesOf({ text: outside?.own ?? '' }).map((sentence) => sentence.trim()),
  );
  const notOwn = sentencesOf({ text: previous })
    .filter((sentence) => !ownSentences.has(sentence.trim()))
    .join('\n');
  return {
    own: framedTextOf({
      text: next,
      texts: [...texts, { source: 'the goal before', text: notOwn }],
    }).own,
    texts,
  };
};
