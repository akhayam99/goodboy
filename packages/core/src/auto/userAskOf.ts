const REVIEW_WORD = /\b(?:review|reviews|reviewed|reviewer|reviewers|revisione)\b/i;

const PULL_NAMED =
  /(?:#\d+|\/pull\/\d+|\/merge_requests\/\d+|\b(?:pr|pull request|merge request)\s+#?\d+)/i;

type TextParams = {
  readonly text: string;
};

type ModelParams = TextParams & {
  readonly model: string;
};

type SlugParams = {
  readonly value: string;
};

const slugOf = ({ value }: SlugParams): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '-');

export const isReviewAskedIn = ({ text }: TextParams): boolean => REVIEW_WORD.test(text);

export const isModelNamedIn = ({ text, model }: ModelParams): boolean => {
  const wanted = slugOf({ value: model });
  return wanted !== '' && slugOf({ value: text }).includes(wanted);
};

export const isPullNamedIn = ({ text }: TextParams): boolean => PULL_NAMED.test(text);

export const userModelIdOf = ({ text }: TextParams): string => slugOf({ value: text });
