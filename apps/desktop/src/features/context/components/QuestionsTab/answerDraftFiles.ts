import type { OpenQuestionId } from '@goodboy/types';
import type { PendingAttachment } from '../../../attachments/pendingAttachment';

type SetParams = {
  readonly questionId: OpenQuestionId;
  readonly attachments: ReadonlyArray<PendingAttachment>;
};

type OfParams = {
  readonly questionId: OpenQuestionId;
};

const drafts = new Map<OpenQuestionId, ReadonlyArray<PendingAttachment>>();

export const answerDraftFiles = {
  set: ({ questionId, attachments }: SetParams): void => {
    if (attachments.length === 0) {
      drafts.delete(questionId);
      return;
    }
    drafts.set(questionId, attachments);
  },
  of: ({ questionId }: OfParams): ReadonlyArray<PendingAttachment> => drafts.get(questionId) ?? [],
  clear: ({ questionId }: OfParams): void => {
    drafts.delete(questionId);
  },
};
