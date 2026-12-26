import { isEmptyExplanation } from '@goodboy/core/summarizer';
import type { SessionContextItem } from '@goodboy/types';

type Params = {
  readonly items: ReadonlyArray<SessionContextItem>;
};

export const shownContextItems = ({ items }: Params): ReadonlyArray<SessionContextItem> =>
  items.filter((item) => item.kind !== 'learning' || !isEmptyExplanation(item));
