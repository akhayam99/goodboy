import type { Answer } from '../../commands/answer';

type Params = {
  readonly answer: Answer;
};

export const answerLineOf = ({ answer }: Params): string => {
  const pr = answer.facts.find((fact) => fact.label === 'Pull request');
  return pr === undefined || answer.headline.includes(pr.value)
    ? answer.headline
    : `${answer.headline} (pull request ${pr.value})`;
};
