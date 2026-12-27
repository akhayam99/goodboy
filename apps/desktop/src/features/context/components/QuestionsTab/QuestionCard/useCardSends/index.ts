import type { OpenQuestionId } from '@goodboy/types';
import type { LastWordsField } from '../../../../../../shared/dictation/lastWords';
import { useLastWords } from '../../../../../../shared/hooks/useLastWords';

type Params = {
  readonly questionId: OpenQuestionId;
  readonly text: string;
  readonly canAnswer: boolean;
  readonly onAnswer: () => void;
  readonly onSendAsMessage: (() => void) | null;
};

type CardSends = Readonly<{
  lastWords: LastWordsField;
  submit: () => void;
  sendAsMessage: (() => void) | null;
}>;

export const useCardSends = ({
  questionId,
  text,
  canAnswer,
  onAnswer,
  onSendAsMessage,
}: Params): CardSends => {
  const lastWords = useLastWords<'answer' | 'message'>({
    text,
    targetKey: questionId,
    onSend: ({ mode }) => {
      if (mode === 'message') {
        onSendAsMessage?.();
        return;
      }
      if (canAnswer) {
        onAnswer();
      }
    },
  });
  return {
    lastWords,
    submit: () => lastWords.submit({ mode: 'answer' }),
    sendAsMessage: onSendAsMessage === null ? null : () => lastWords.submit({ mode: 'message' }),
  };
};
