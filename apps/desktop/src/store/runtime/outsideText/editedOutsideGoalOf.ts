import { framedTextOf } from './framedTextOf';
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
  const notOwn = framedTextOf({
    text: previous,
    texts: [{ source: 'the person', text: outside?.own ?? '' }],
  }).own;
  return {
    own: framedTextOf({
      text: next,
      texts: [...texts, { source: 'the goal before', text: notOwn }],
    }).own,
    texts,
  };
};
