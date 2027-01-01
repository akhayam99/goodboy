import { AUTO_ANSWERS_MAX, AUTO_OLD_ASK_CHARS, AUTO_USER_ASK_CHARS } from './limits';
import { oneLine } from './oneLine';

type Params = {
  readonly answers: ReadonlyArray<string>;
};

export const answersGivenBlockOf = ({ answers }: Params): string => {
  if (answers.length === 0) {
    return '';
  }
  const newest = answers.length - AUTO_ANSWERS_MAX;
  return [
    'ANSWERS THE USER GAVE, OLDEST FIRST. They still hold. Do not ask for them again.',
    ...answers.map(
      (text, index) =>
        `- ${oneLine({ text, max: index < newest ? AUTO_OLD_ASK_CHARS : AUTO_USER_ASK_CHARS })}`,
    ),
  ].join('\n');
};
