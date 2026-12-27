type Params = {
  readonly answers: ReadonlyArray<string>;
};

const ANSWER_LIMIT = 3;
const LETTER_LIMIT = 40;
const LINE_LETTERS = 66;

export const areShortAnswers = ({ answers }: Params): boolean =>
  answers.length <= ANSWER_LIMIT &&
  answers.every((answer) => answer.length < LETTER_LIMIT) &&
  answers.reduce((letters, answer) => letters + answer.length, 0) <= LINE_LETTERS;
