type Params = Readonly<{
  text: string;
}>;

type SentenceParams = Readonly<{
  sentence: string;
}>;

export type PullRequestSentence = Readonly<{
  sentence: string;
  isRefused: boolean;
  isDecisive: boolean;
}>;

const PULL_REQUEST_WORDS = /\b(?:pull[ -]requests?|merge requests?|prs?)\b/i;

const REFUSAL_WORDS = /\b(?:no|not|never|without|don't|dont|do not|skip|non(?!-)|mai|senza)\b/i;

const ACTION_WORDS =
  /\b(?:open|opens|create|raise|make|file|submit|send|publish|apri|aprila|aprire|aprirla|crea|creala|creare|fai|metti)\b/i;

const SENTENCE_BREAKS = /(?<=[.!?;\n])/;

const QUESTION_STARTS =
  /^\s*(?:did|do(?!\s+not\b)|does|can|could|should|is|are|how|why|what|when|where|will|would|hai|puoi|come|perché|quando|è)(?=\s|$)/i;

const POLITE_REQUEST =
  /^\s*(?:(?:can|could|would|will)\s+you|puoi|potresti)\s+(?:please\s+|per favore\s+)?(?:open|create|raise|make|file|submit|send|publish|apri|aprire|aprirla|crea|creare|fai|fare)\b/i;

const INFORMATION_WORDS = /\b(?:explain|describe|how to|spiega|come si)\b/i;

const isInstructionIn = ({ sentence }: SentenceParams): boolean =>
  POLITE_REQUEST.test(sentence) ||
  (!sentence.trimEnd().endsWith('?') &&
    !QUESTION_STARTS.test(sentence) &&
    !INFORMATION_WORDS.test(sentence));

export const pullRequestSentencesOf = ({ text }: Params): ReadonlyArray<PullRequestSentence> =>
  text
    .split(SENTENCE_BREAKS)
    .map((sentence) => sentence.trim())
    .filter((sentence) => PULL_REQUEST_WORDS.test(sentence))
    .map((sentence) => {
      const isInstruction = isInstructionIn({ sentence });
      const isRefused = isInstruction && REFUSAL_WORDS.test(sentence);
      return {
        sentence,
        isRefused,
        isDecisive: isRefused || (isInstruction && ACTION_WORDS.test(sentence)),
      };
    });
