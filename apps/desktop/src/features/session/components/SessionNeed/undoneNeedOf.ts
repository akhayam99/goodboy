import type { UndoneAnswer } from '../../../../store/slices/open-questions/held/heldAnswer';
import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';

type Params = {
  readonly items: ReadonlyArray<NeedsYouItem>;
  readonly undone: UndoneAnswer | null;
  readonly shownAtMs: number;
};

export const undoneNeedOf = ({ items, undone, shownAtMs }: Params): NeedsYouItem | null =>
  undone === null || undone.atMs <= shownAtMs
    ? null
    : (items.find((item) => item.kind === 'question' && item.question.id === undone.questionId) ??
      null);
