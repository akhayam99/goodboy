import { plainTextOf } from '../loop/plainTextOf';
import { ABBREVIATIONS } from './ABBREVIATIONS';
import { spokenTokenOf } from './spokenTokenOf';

const MAX_SENTENCES = 2;
const MAX_CHARS = 240;
const WHOLE_SENTENCES = 12;
const WHOLE_CHARS = 1_200;
const FENCE = /^\s*(?:```|~~~)/;
const SILENT_LINE = /^\s*(?:[-*+]\s|\d+[.)]\s|#|\||>)/;
const LINK = /!?\[([^[\]]*)\]\([^()\s]*\)/g;
const PLAIN_CODE = /`([\p{L}\p{N} -]+)`/gu;
const EMPHASIS = /\*+|~~/g;
const OPEN_UNDERSCORE = /(^|[\s"'(])_{1,2}(?=\S)/g;
const CLOSE_UNDERSCORE = /_{1,2}(?=$|[\s"').,;:!?])/g;
const SENTENCE_END = /[.!?…]["')]*$/;
const CLAUSE_END = /[,;:]$/;
const MIN_CLAUSE_CHARS = 60;
const WORD_CHAR = /[\p{L}\p{N}]/u;

type Params = {
  readonly markdown: string;
  readonly isWhole?: boolean;
};

type TextParams = {
  readonly text: string;
};

const paragraphsOf = ({ markdown }: Params): ReadonlyArray<string> => {
  const paragraphs: string[] = [];
  let lines: string[] = [];
  let isFenced = false;
  const close = (): void => {
    if (lines.length > 0) {
      paragraphs.push(lines.join(' '));
    }
    lines = [];
  };
  for (const line of markdown.split('\n')) {
    if (FENCE.test(line)) {
      isFenced = !isFenced;
      close();
      continue;
    }
    if (isFenced || line.trim() === '' || SILENT_LINE.test(line)) {
      close();
      continue;
    }
    lines.push(line.trim());
  }
  close();
  return paragraphs;
};

const unmarkedOf = ({ text }: TextParams): string =>
  text
    .replace(LINK, '$1')
    .replace(PLAIN_CODE, '$1')
    .replace(EMPHASIS, '')
    .replace(OPEN_UNDERSCORE, '$1')
    .replace(CLOSE_UNDERSCORE, '');

type WordParams = {
  readonly word: string;
};

const isAbbreviation = ({ word }: WordParams): boolean => {
  const bare = word.replace(/^["'(]+/, '').replace(/\.$/, '');
  return word.endsWith('.') && ABBREVIATIONS.has(bare.toLowerCase());
};

const writtenSentencesOf = ({ text }: TextParams): ReadonlyArray<string> => {
  const sentences: string[] = [];
  let words: string[] = [];
  for (const word of text.split(/\s/).filter((part) => part !== '')) {
    words.push(word);
    if (SENTENCE_END.test(word) && !isAbbreviation({ word })) {
      sentences.push(words.join(' '));
      words = [];
    }
  }
  return words.length === 0 ? sentences : [...sentences, words.join(' ')];
};

const speakableOf = ({ text }: TextParams): string | null => {
  const words: string[] = [];
  for (const token of text.split(' ')) {
    const word = spokenTokenOf({ token });
    if (word === null) {
      return null;
    }
    if (word !== '') {
      words.push(word);
    }
  }
  const spoken = words.join(' ');
  return WORD_CHAR.test(spoken) ? spoken : null;
};

const cutToFit = ({ text }: TextParams): string => {
  if (text.length <= MAX_CHARS) {
    return text;
  }
  const words: string[] = [];
  let length = 0;
  for (const word of text.split(' ')) {
    if (length + word.length > MAX_CHARS) {
      break;
    }
    words.push(word);
    length += word.length + 1;
  }
  const clauseAt = words.reduce((at, word, index) => (CLAUSE_END.test(word) ? index : at), -1);
  const clause = words.slice(0, clauseAt + 1).join(' ');
  if (clause.length >= MIN_CLAUSE_CHARS) {
    return clause.replace(CLAUSE_END, '.');
  }
  return words.length === 0 ? text.slice(0, MAX_CHARS) : words.join(' ');
};

export const spokenReplyOf = ({ markdown, isWhole = false }: Params): string | null => {
  const text = plainTextOf({ text: markdown }) ?? '';
  const spoken = paragraphsOf({ markdown: text })
    .flatMap((paragraph) => writtenSentencesOf({ text: unmarkedOf({ text: paragraph }) }))
    .flatMap((sentence) => speakableOf({ text: sentence }) ?? [])
    .slice(0, isWhole ? WHOLE_SENTENCES : MAX_SENTENCES);
  const [first] = spoken;
  if (first === undefined) {
    return null;
  }
  const whole = spoken.join(' ');
  return whole.length <= (isWhole ? WHOLE_CHARS : MAX_CHARS) ? whole : cutToFit({ text: first });
};
