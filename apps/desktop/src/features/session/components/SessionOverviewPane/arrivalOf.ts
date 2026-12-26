import type { ArrivalKind } from './arrivalKind';
import type { NeedsYouItem } from './needsYouItemsOf';

type Params = {
  readonly needsYou: ReadonlyArray<NeedsYouItem>;
  readonly shownIds: ReadonlyArray<string>;
  readonly hasNewFailure: boolean;
  readonly hasNewWork: boolean;
  readonly hasNewStep: boolean;
};

export const arrivalOf = ({
  needsYou,
  shownIds,
  hasNewFailure,
  hasNewWork,
  hasNewStep,
}: Params): ArrivalKind | null => {
  if (hasNewFailure) {
    return 'failure';
  }
  const shown = new Set(shownIds);
  const [first] = needsYou.filter((item) => !shown.has(item.id));
  if (first !== undefined) {
    return first.kind === 'question' ? 'question' : 'needs-you';
  }
  if (hasNewStep) {
    return 'step';
  }
  return hasNewWork ? 'work' : null;
};
