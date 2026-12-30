import { fitWords } from './fitWords';
import { firstWordCaseOf } from './firstWordCaseOf';

type Params = {
  readonly before: string;
  readonly after: string;
  readonly text: string;
  readonly isEndSaid: boolean;
  readonly isHeardFromStart: boolean;
  readonly isOneLine: boolean;
  readonly room: number;
  readonly names: ReadonlyArray<string>;
};

type TextParams = {
  readonly text: string;
};

type EndParams = Pick<Params, 'after' | 'text' | 'isEndSaid' | 'isOneLine'>;

const OPENS_BEFORE = /[([{\u00ab\u201c\u2018\u2019'/@#]$/u;
const CLOSES_FIRST = /^[.,;:!?)\]}\u00bb\u201d\u2026%]/u;
const SENTENCE_MARK = /[.!?]/u;

const isInQuote = ({ text }: TextParams): boolean =>
  ((text.split('\n').at(-1) ?? '').match(/"/gu) ?? []).length % 2 === 1;

const withoutUnsaidEnd = ({ after, text, isEndSaid, isOneLine }: EndParams): string => {
  if (isEndSaid || !/[^.][.,]$/u.test(text)) {
    return text;
  }
  const rest = text.slice(0, -1);
  const isGoingOn = /^\s*(?:[\p{Ll}]|[.,;:!?)\]}])/u.test(after);
  const isPhrase = isOneLine && !SENTENCE_MARK.test(rest);
  return text.endsWith(',') || isGoingOn || isPhrase ? rest : text;
};

export const joinDictation = ({
  before,
  after,
  text,
  isEndSaid,
  isHeardFromStart,
  isOneLine,
  room,
  names,
}: Params): string => {
  const flat = isOneLine ? text.replace(/\s*\n\s*/gu, ' ').trim() : text;
  const ended = withoutUnsaidEnd({ after, text: flat, isEndSaid, isOneLine });
  const field = `${before}\n${ended}\n${after}`;
  const words = isHeardFromStart ? firstWordCaseOf({ before, text: ended, field, names }) : ended;
  if (words === '') {
    return '';
  }
  const isTight =
    before === '' ||
    /\s$/u.test(before) ||
    OPENS_BEFORE.test(before) ||
    (before.endsWith('"') && isInQuote({ text: before })) ||
    CLOSES_FIRST.test(words) ||
    words.startsWith('\n');
  const isClosed =
    after === '' ||
    /^\s/u.test(after) ||
    CLOSES_FIRST.test(after) ||
    (after.startsWith('"') && isInQuote({ text: before })) ||
    /\s$/u.test(words);
  const lead = isTight ? '' : ' ';
  const trail = isClosed ? '' : ' ';
  const fitted = fitWords({ text: words, room: room - lead.length - trail.length });
  return fitted === '' ? '' : `${lead}${fitted}${trail}`;
};
