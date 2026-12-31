const PREFIX = 'browser-ask:';

type IdParams = {
  readonly askId: string;
  readonly attemptId: string;
};

type QuestionParams = {
  readonly questionId: string | null;
};

export const browserAskQuestion = {
  idOf: ({ askId, attemptId }: IdParams): string => `${PREFIX}${askId}:${attemptId}`,
  askIdOf: ({ questionId }: QuestionParams): string | null => {
    if (questionId === null || !questionId.startsWith(PREFIX)) {
      return null;
    }
    const rest = questionId.slice(PREFIX.length);
    return rest.slice(0, rest.indexOf(':'));
  },
};
