import type { AttachmentInput } from '@goodboy/types';
import type { AnsweredAsk } from '../../../features/permissions/askBatchOf';

type HoldParams = {
  readonly toolUseId: string;
  readonly attachments: ReadonlyArray<AttachmentInput>;
};

type HeldParams = {
  readonly held: ReadonlyArray<Pick<AnsweredAsk, 'toolUseId'>>;
};

const files = new Map<string, ReadonlyArray<AttachmentInput>>();

export const heldDenialFiles = {
  hold: ({ toolUseId, attachments }: HoldParams): void => {
    if (attachments.length === 0) {
      return;
    }
    files.set(toolUseId, attachments);
  },
  of: ({ held }: HeldParams): ReadonlyArray<AttachmentInput> =>
    held.flatMap((ask) => files.get(ask.toolUseId) ?? []),
  forget: ({ held }: HeldParams): void => {
    for (const ask of held) {
      files.delete(ask.toolUseId);
    }
  },
};
