const OQ_ANSWER_OPEN = '<<oq-answers>>';
const OQ_ANSWER_CLOSE = '<</oq-answers>>';

export const wrapOpenQuestionAnswers = (body: string): string =>
  `${OQ_ANSWER_OPEN}\n${body}\n${OQ_ANSWER_CLOSE}`;

export const isOpenQuestionAnswerText = (text: string): boolean =>
  text.trimStart().startsWith(OQ_ANSWER_OPEN);

type AnswerTextParams = {
  readonly text: string;
};

export const openQuestionAnswerBodyOf = ({ text }: AnswerTextParams): string =>
  isOpenQuestionAnswerText(text)
    ? text.replace(OQ_ANSWER_OPEN, '').replace(OQ_ANSWER_CLOSE, '').trim()
    : text;

const AGENT_SOURCE_START = '\n  Source: an agent answered';

export const openQuestionAnswerLineOf = ({ text }: AnswerTextParams): string => {
  if (!isOpenQuestionAnswerText(text)) {
    return text;
  }
  const answers = openQuestionAnswerBodyOf({ text })
    .split('\n- Q: ')
    .slice(1)
    .map((entry) => entry.split('\n  A: ').slice(1).join(' '))
    .map((answer) => (answer.split(AGENT_SOURCE_START)[0] ?? '').replace(/\s+/g, ' ').trim())
    .filter((answer) => answer !== '');
  if (answers.length === 0) {
    return 'Answers to open questions';
  }
  return `${answers.length === 1 ? 'Answer' : 'Answers'}: ${answers.join('; ')}`;
};
