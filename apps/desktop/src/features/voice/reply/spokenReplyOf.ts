import { plainTextOf } from '../loop/plainTextOf';
import { isSpeakableSentence } from './isSpeakableSentence';

const MAX_SENTENCES = 2;
const MAX_CHARS = 240;
const FENCE = /^\s*(?:```|~~~)/;
const SILENT_LINE = /^\s*(?:[-*+]\s|\d+[.)]\s|#|\||>)/;
const LINK = /!?\[([^[\]]*)\]\([^()\s]*\)/g;
const PLAIN_CODE = /`([\p{L}\p{N} -]+)`/gu;
const EMPHASIS = /\*+|~~/g;
const OPEN_UNDERSCORE = /(^|[\s"'(])_{1,2}(?=\S)/g;
const CLOSE_UNDERSCORE = /_{1,2}(?=$|[\s"').,;:!?])/g;
const SENTENCE_END = /[.!?…]["')]*$/;

type Params = {
  readonly markdown: string;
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

const spokenSentencesOf = ({ text }: TextParams): ReadonlyArray<string> => {
  const sentences: string[] = [];
  let words: string[] = [];
  for (const word of text.split(/\s/).filter((part) => part !== '')) {
    words.push(word);
    if (SENTENCE_END.test(word)) {
      sentences.push(words.join(' '));
      words = [];
    }
  }
  return words.length === 0 ? sentences : [...sentences, words.join(' ')];
};

const cutAtWord = ({ text }: TextParams): string => {
  if (text.length <= MAX_CHARS) {
    return text;
  }
  const head = text.slice(0, MAX_CHARS + 1);
  const space = head.lastIndexOf(' ');
  return space <= 0 ? text.slice(0, MAX_CHARS) : head.slice(0, space);
};

export const spokenReplyOf = ({ markdown }: Params): string | null => {
  const text = plainTextOf({ text: markdown }) ?? '';
  const spoken = paragraphsOf({ markdown: text })
    .flatMap((paragraph) => spokenSentencesOf({ text: unmarkedOf({ text: paragraph }) }))
    .filter((sentence) => isSpeakableSentence({ sentence }))
    .slice(0, MAX_SENTENCES);
  const [first] = spoken;
  if (first === undefined) {
    return null;
  }
  const whole = spoken.join(' ');
  return whole.length <= MAX_CHARS ? whole : cutAtWord({ text: first });
};
