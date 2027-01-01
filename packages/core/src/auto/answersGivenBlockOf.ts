import { openQuestionAnswersOf, type OpenQuestionAnswer } from '../context/open-question-helpers';
import { NOTED_INTRO, NOTED_SOURCE } from '../notedFrame';
import { quotesTextOf } from '../quotesTextOf';
import { saidPartsOf } from '../saidPartsOf';
import { untrustedBlock } from '../untrustedBlock';
import { AUTO_ANSWERS_MAX, AUTO_OLD_ASK_CHARS, AUTO_USER_ASK_CHARS } from './limits';
import { oneLine } from './oneLine';

type Params = {
  readonly answers: ReadonlyArray<string>;
};

type EntriesParams = {
  readonly entries: ReadonlyArray<OpenQuestionAnswer>;
};

type LineParams = {
  readonly entry: OpenQuestionAnswer;
  readonly max: number;
};

const givenLineOf = ({ entry, max }: LineParams): string => {
  const { own, quotes } = saidPartsOf({ text: entry.answer });
  const asked =
    entry.question === null
      ? ''
      : ` (the question an agent asked: "${oneLine({ text: entry.question, max })}")`;
  return [`- ${oneLine({ text: own, max })}${asked}`, quotesTextOf({ quotes, max })]
    .filter((part) => part !== '')
    .join('\n');
};

const givenLinesOf = ({ entries }: EntriesParams): ReadonlyArray<string> =>
  entries.map((entry, index) =>
    givenLineOf({
      entry,
      max: index < entries.length - AUTO_ANSWERS_MAX ? AUTO_OLD_ASK_CHARS : AUTO_USER_ASK_CHARS,
    }),
  );

export const answersGivenBlockOf = ({ answers }: Params): string => {
  const entries = answers.flatMap((text) => openQuestionAnswersOf({ text }));
  const given = givenLinesOf({ entries: entries.filter((entry) => !entry.isByAgent) });
  const agents = givenLinesOf({ entries: entries.filter((entry) => entry.isByAgent) });
  return [
    ...(given.length === 0
      ? []
      : [
          'ANSWERS THE USER GAVE, OLDEST FIRST. They still hold. Do not ask for them again.',
          ...given,
        ]),
    ...(agents.length === 0
      ? []
      : [
          `ANSWERS AGENTS GAVE FOR THE USER. Do not ask for them again. ${NOTED_INTRO}`,
          untrustedBlock({ source: NOTED_SOURCE, text: agents.join('\n') }),
        ]),
  ].join('\n');
};
