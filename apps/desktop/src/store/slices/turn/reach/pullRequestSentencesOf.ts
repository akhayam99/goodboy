type Params = Readonly<{
  text: string;
}>;

export type PullRequestSentence = Readonly<{
  sentence: string;
  isRefused: boolean;
  isDecisive: boolean;
}>;

const PULL_REQUEST_WORDS = /\b(?:pull[ -]requests?|merge requests?|prs?)\b/i;

const REFUSAL_WORDS = /\b(?:no|not|never|without|don't|dont|do not|skip)\b/i;

const ACTION_WORDS =
  /\b(?:open|opens|create|raise|make|file|submit|send|publish|apri|aprila|crea|creala|fai|metti)\b/i;

const SENTENCE_BREAKS = /[.!?;\n]/;

export const pullRequestSentencesOf = ({ text }: Params): ReadonlyArray<PullRequestSentence> =>
  text
    .split(SENTENCE_BREAKS)
    .filter((sentence) => PULL_REQUEST_WORDS.test(sentence))
    .map((sentence) => {
      const isRefused = REFUSAL_WORDS.test(sentence);
      return { sentence, isRefused, isDecisive: isRefused || ACTION_WORDS.test(sentence) };
    });
