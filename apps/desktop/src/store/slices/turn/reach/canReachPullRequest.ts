type Params = Readonly<{
  goal: string;
  content: string;
}>;

type TextParams = Readonly<{
  text: string;
}>;

const PULL_REQUEST_WORDS = /\b(?:pull[ -]requests?|merge requests?|prs?)\b/i;

const REFUSAL_WORDS = /\b(?:no|not|never|without|don't|dont|do not|skip)\b/i;

const SENTENCE_BREAKS = /[.!?;\n]/;

const isReachedIn = ({ text }: TextParams): boolean =>
  text
    .split(SENTENCE_BREAKS)
    .some((sentence) => PULL_REQUEST_WORDS.test(sentence) && !REFUSAL_WORDS.test(sentence));

export const canReachPullRequest = ({ goal, content }: Params): boolean =>
  isReachedIn({ text: goal }) || isReachedIn({ text: content });
