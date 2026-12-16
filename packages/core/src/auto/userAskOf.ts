const REVIEW_WORD = /\b(?:review|reviews|reviewed|reviewer|reviewers|revisione)\b/i;

type TextParams = {
  readonly text: string;
};

type ModelParams = TextParams & {
  readonly model: string;
};

const WORD = /[a-z0-9]+(?:\.[a-z0-9]+)*/g;

const askWordsOf = ({ text }: TextParams): ReadonlyArray<string> =>
  text.toLowerCase().match(WORD) ?? [];

export const isReviewAskedIn = ({ text }: TextParams): boolean => REVIEW_WORD.test(text);

export const isModelNamedIn = ({ text, model }: ModelParams): boolean => {
  const wanted = askWordsOf({ text: model });
  const given = askWordsOf({ text });
  if (wanted.length === 0) {
    return false;
  }
  return given.some((_, start) => wanted.every((token, offset) => given[start + offset] === token));
};

type DigitParams = {
  readonly char: string | undefined;
};

type MarkerParams = TextParams & {
  readonly marker: string;
};

const isDigit = ({ char }: DigitParams): boolean =>
  char !== undefined && char >= '0' && char <= '9';

const LINK_MARKERS = ['/pull/', '/merge_requests/'];

const PULL_PHRASES = [['pr'], ['pull', 'request'], ['merge', 'request']];

const isNumberAfter = ({ text, marker }: MarkerParams): boolean => {
  let from = text.indexOf(marker);
  while (from !== -1) {
    if (isDigit({ char: text[from + marker.length] })) {
      return true;
    }
    from = text.indexOf(marker, from + 1);
  }
  return false;
};

const isHashNumberIn = ({ text }: TextParams): boolean =>
  [...text].some((char, at) => char === '#' && isDigit({ char: text[at + 1] }));

const isPhraseNumberIn = ({ text }: TextParams): boolean => {
  const words = askWordsOf({ text });
  return words.some((_, start) =>
    PULL_PHRASES.some(
      (phrase) =>
        phrase.every((word, offset) => words[start + offset] === word) &&
        /^[0-9]+$/.test(words[start + phrase.length] ?? ''),
    ),
  );
};

export const isPullNamedIn = ({ text }: TextParams): boolean => {
  const lower = text.toLowerCase();
  return (
    isHashNumberIn({ text }) ||
    LINK_MARKERS.some((marker) => isNumberAfter({ text: lower, marker })) ||
    isPhraseNumberIn({ text })
  );
};
