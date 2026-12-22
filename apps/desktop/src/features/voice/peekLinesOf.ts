import type { Answer } from '../commands/answer';

type Params = {
  readonly answer: Answer;
};

export const PEEK_ANSWER_LINES = 3;

export const peekLinesOf = ({ answer }: Params): ReadonlyArray<string> =>
  [
    answer.headline,
    ...answer.facts.map((fact) => `${fact.label}: ${fact.value}`),
    ...answer.items.map((item) =>
      item.detail === null ? item.label : `${item.label}, ${item.detail}`,
    ),
  ].slice(0, PEEK_ANSWER_LINES);
