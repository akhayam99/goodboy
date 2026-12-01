import type { ActionCardModel } from './actionCardsOf';

export const NEXT_LIMIT = 3;

type Params = {
  readonly cards: ReadonlyArray<ActionCardModel>;
};

type CardParams = {
  readonly card: ActionCardModel;
};

export type OverviewMoves = Readonly<{
  needsYou: ReadonlyArray<ActionCardModel>;
  next: ReadonlyArray<ActionCardModel>;
  rest: ReadonlyArray<ActionCardModel>;
}>;

const isQuestionCard = ({ card }: CardParams): boolean => {
  const { source } = card;
  if (source.kind === 'owner') {
    return source.owner.questionIds.length > 0;
  }
  return source.kind === 'suggestion' && source.suggestion.kind === 'answer-questions';
};

export const overviewMovesOf = ({ cards }: Params): OverviewMoves => {
  const moves = cards.filter((card) => !isQuestionCard({ card }));
  const needsYou = moves.filter((card) => card.band === 0);
  const others = moves.filter((card) => card.band !== 0);
  return {
    needsYou,
    next: others.slice(0, NEXT_LIMIT),
    rest: others.slice(NEXT_LIMIT),
  };
};
