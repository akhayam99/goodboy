import { DELEGATE_TITLE_WORDS } from '@goodboy/core/auto';
import { cutAtWordOf } from './cutAtWordOf';
import { openingSentenceOf } from './openingSentenceOf';
import { withoutRawIdsOf } from './withoutRawIdsOf';

type Params = {
  readonly request: Readonly<Record<string, unknown>>;
};

type TextParams = {
  readonly text: string;
};

const TITLE_CHARS = 60;
const LEAD_MARKS = new Set(['#', '-', '*', '>', ' ']);

const isHeadingLine = ({ text }: TextParams): boolean => {
  const line = text.trim();
  return line.startsWith('#') || line.endsWith(':');
};

const taskLineOf = ({ text }: TextParams): string =>
  text
    .split('\n')
    .filter((line) => !isHeadingLine({ text: line }))
    .map((line) => {
      let start = 0;
      while (start < line.length && LEAD_MARKS.has(line.charAt(start))) {
        start += 1;
      }
      return line.slice(start).trim();
    })
    .find((line) => line !== '') ?? '';

const wordsOf = ({ text }: TextParams): string =>
  text
    .split(' ')
    .filter((word) => word !== '')
    .slice(0, DELEGATE_TITLE_WORDS)
    .join(' ');

export const taskTitleOf = ({ request }: Params): string | null => {
  const title = request['title'];
  if (typeof title === 'string') {
    const words = wordsOf({ text: withoutRawIdsOf({ text: title.replaceAll('\n', ' ').trim() }) });
    if (words !== '') {
      return words;
    }
  }
  const task = request['task'];
  if (typeof task !== 'string') {
    return null;
  }
  const line = withoutRawIdsOf({ text: taskLineOf({ text: task }) });
  const sentence = openingSentenceOf({ text: line }).trim();
  return sentence === '' ? null : cutAtWordOf({ text: sentence, max: TITLE_CHARS });
};
