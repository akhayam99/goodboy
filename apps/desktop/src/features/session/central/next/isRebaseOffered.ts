import type { ActionCardModel } from './actionCardsOf';

type Params = {
  readonly cards: ReadonlyArray<ActionCardModel>;
};

export const isRebaseOffered = ({ cards }: Params): boolean =>
  cards.some(
    ({ source }) => source.kind === 'suggestion' && source.suggestion.kind === 'rebase-project',
  );
