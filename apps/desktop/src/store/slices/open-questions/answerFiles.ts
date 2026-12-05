import type { AttachmentInput, OpenQuestionId } from '@goodboy/types';

type StageParams = {
  readonly questionId: OpenQuestionId;
  readonly inputs: ReadonlyArray<AttachmentInput>;
};

type QuestionIdsParams = {
  readonly questionIds: ReadonlyArray<OpenQuestionId>;
};

const staged = new Map<OpenQuestionId, ReadonlyArray<AttachmentInput>>();

export const answerFiles = {
  stage: ({ questionId, inputs }: StageParams): void => {
    if (inputs.length === 0) {
      staged.delete(questionId);
      return;
    }
    staged.set(questionId, inputs);
  },
  of: ({ questionIds }: QuestionIdsParams): ReadonlyArray<AttachmentInput> =>
    questionIds.flatMap((questionId) => staged.get(questionId) ?? []),
  clear: ({ questionIds }: QuestionIdsParams): void => {
    for (const questionId of questionIds) {
      staged.delete(questionId);
    }
  },
};
