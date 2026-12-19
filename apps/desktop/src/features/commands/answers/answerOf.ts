import type { Answer, AnswerFact, AnswerItem, AnswerTarget } from '../answer';
import type { TouchedId } from '../stepOutcome';

type Params = {
  readonly headline: string;
  readonly now: number;
  readonly facts?: ReadonlyArray<AnswerFact>;
  readonly target?: AnswerTarget | null;
  readonly items?: ReadonlyArray<AnswerItem>;
  readonly asOf?: number | null;
  readonly about?: ReadonlyArray<TouchedId>;
};

export const MAX_ANSWER_FACTS = 4;

export const MAX_ANSWER_ITEMS = 5;

export const answerOf = ({
  headline,
  now,
  facts = [],
  target = null,
  items = [],
  asOf = null,
  about = [],
}: Params): Answer => ({
  headline,
  facts: facts.filter((fact) => fact.value !== '').slice(0, MAX_ANSWER_FACTS),
  target,
  items: items.slice(0, MAX_ANSWER_ITEMS),
  asOf: asOf ?? now,
  ...(about.length === 0 ? {} : { about }),
});
