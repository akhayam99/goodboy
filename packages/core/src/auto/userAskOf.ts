const REVIEW_WORD = /\b(?:review|reviews|reviewed|reviewer|reviewers|revisione)\b/i;

const PULL_NAMED =
  /(?:#\d+|\/pull\/\d+|\/merge_requests\/\d+|\b(?:pr|pull request|merge request)\s+#?\d+)/i;

type TextParams = {
  readonly text: string;
};

type ModelParams = TextParams & {
  readonly model: string;
};

const EDGE_PUNCTUATION = /^[^a-z0-9]+|[^a-z0-9]+$/g;

const askWordsOf = ({ text }: TextParams): ReadonlyArray<string> =>
  text
    .toLowerCase()
    .split(/[\s_-]+/)
    .map((token) => token.replace(EDGE_PUNCTUATION, ''))
    .filter((token) => token !== '');

export const isReviewAskedIn = ({ text }: TextParams): boolean => REVIEW_WORD.test(text);

export const isModelNamedIn = ({ text, model }: ModelParams): boolean => {
  const wanted = askWordsOf({ text: model });
  const given = askWordsOf({ text });
  if (wanted.length === 0) {
    return false;
  }
  return given.some((_, start) => wanted.every((token, offset) => given[start + offset] === token));
};

export const isPullNamedIn = ({ text }: TextParams): boolean => PULL_NAMED.test(text);
