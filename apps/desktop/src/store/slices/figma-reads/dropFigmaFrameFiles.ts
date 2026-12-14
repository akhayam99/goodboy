import type { SessionId } from '@goodboy/types';
import { FIGMA_FRAME_FILE_PREFIX } from '../../../features/session/figmaLink/figmaFrameFilePrefix';
import { figmaFrameFileNamesOf } from '../../../features/session/figmaLink/figmaFrameFileNamesOf';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly keepUrl: string | null;
};

export const dropFigmaFrameFiles = async ({ get, sessionId, keepUrl }: Params): Promise<void> => {
  const owner = { type: 'session', id: sessionId } as const;
  await get().loadGoalAttachments(owner);
  const kept = keepUrl === null ? null : figmaFrameFileNamesOf({ url: keepUrl });
  const old = (get().sessionAttachments[sessionId] ?? []).filter(
    (attachment) =>
      attachment.fileName.startsWith(FIGMA_FRAME_FILE_PREFIX) &&
      attachment.fileName !== kept?.image &&
      attachment.fileName !== kept?.text,
  );
  for (const attachment of old) {
    try {
      await get().removeGoalAttachment(owner, attachment.id);
    } catch (error) {
      console.warn('dropping a replaced Figma frame file failed', error);
    }
  }
};
