import { inlineMarkdownText } from '@goodboy/ui';
import { stripControlMarkers } from '@goodboy/core/context';
import type { WorkAnswer } from './workTypes';

type Params = {
  readonly text: string;
};

type Sentence = Readonly<{
  text: string;
  paragraph: number;
  isListed: boolean;
}>;

type SentenceParams = {
  readonly sentence: Sentence;
};

const FENCE = /```[\s\S]*?(?:```|$)/g;
const NOT_PROSE = /^(?:#{1,6}\s|\||>|-{3,}$|={3,}$|\*\*[^*]+\*\*:?$)/;
const LIST_ITEM = /^(?:[-*•]|\d{1,3}[.)])\s+/;
const SENTENCE_END = /(?<=[.!?])\s+(?=\S)/;
const COMMIT_ID = /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/;
const ADDRESS = /https?:\/\/\S/;
const SHORT_CHARS = 12;
const LINE_CHARS = 240;

const PATH_PART = /^[\w@.-]*$/;
const PATH_SIGN = /[\d._-]/;
const AROUND_PATH = /^[("'`[]+|[)"'`\],;:!?.]+$/g;

const hasPath = ({ text }: Params): boolean =>
  text.split(/\s/).some((token) => {
    const parts = token.replace(AROUND_PATH, '').split('/');
    return (
      parts.length > 1 &&
      parts.every((part) => PATH_PART.test(part)) &&
      (parts.length > 2 || parts.some((part) => PATH_SIGN.test(part)))
    );
  });

const hasCommand = ({ text }: Params): boolean =>
  text.split('`').some((part, index) => index % 2 === 1 && /\s/.test(part));

const isPlain = ({ sentence }: SentenceParams): boolean => {
  const { text } = sentence;
  return (
    !text.endsWith(':') &&
    !COMMIT_ID.test(text) &&
    !ADDRESS.test(text) &&
    !hasPath({ text }) &&
    !hasCommand({ text })
  );
};

const plainWordsOf = ({ text }: Params): string =>
  inlineMarkdownText({ text, shouldStripUnmatchedMarkers: true }).replace(/\s+/g, ' ').trim();

const sentencesOf = ({ text }: Params): ReadonlyArray<Sentence> => {
  const sentences: Array<Sentence> = [];
  let paragraph = 0;
  for (const raw of text.replace(FENCE, '\n\n').split('\n')) {
    const line = raw.trim();
    if (line === '' || NOT_PROSE.test(line)) {
      paragraph += 1;
      continue;
    }
    const isListed = LIST_ITEM.test(line);
    if (isListed) {
      paragraph += 1;
    }
    for (const part of line.replace(LIST_ITEM, '').split(SENTENCE_END)) {
      sentences.push({ text: part.trim(), paragraph, isListed });
    }
  }
  return sentences.filter((sentence) => sentence.text !== '');
};

const isShort = ({ sentence }: SentenceParams): boolean => sentence.text.length <= SHORT_CHARS;

const isFull = ({ sentence }: SentenceParams): boolean =>
  isPlain({ sentence }) && !isShort({ sentence });

type RunParams = {
  readonly sentences: ReadonlyArray<Sentence>;
  readonly start: number;
};

const plainRunOf = ({ sentences, start }: RunParams): ReadonlyArray<string> => {
  const first = sentences[start];
  if (first === undefined) {
    return [];
  }
  const run = [first.text];
  for (const sentence of sentences.slice(start + 1)) {
    const isNext = sentence.paragraph === first.paragraph && isPlain({ sentence });
    if (!isNext || run.join(' ').length + sentence.text.length > LINE_CHARS) {
      break;
    }
    run.push(sentence.text);
  }
  return run;
};

export const answerTextOf = ({ text }: Params): WorkAnswer | null => {
  const written = stripControlMarkers(text).trim();
  const sentences = sentencesOf({ text: written });
  const [opening] = sentences;
  if (opening === undefined) {
    return null;
  }
  const prose = sentences.findIndex((sentence) => !sentence.isListed && isFull({ sentence }));
  const start = Math.max(
    prose === -1 ? sentences.findIndex((sentence) => isFull({ sentence })) : prose,
    0,
  );
  const lead =
    start > 0 && isPlain({ sentence: opening }) && isShort({ sentence: opening })
      ? [opening.text]
      : [];
  return {
    line: plainWordsOf({ text: [...lead, ...plainRunOf({ sentences, start })].join(' ') }),
    written,
  };
};
