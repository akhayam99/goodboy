import type { GoalAttachment, SessionId } from '@goodboy/types';
import type { FigmaFrameAccess } from '../../../features/session/figmaLink/figmaFrameAccess';
import { figmaFrameFileNamesOf } from '../../../features/session/figmaLink/figmaFrameFileNamesOf';
import { attachmentAbsolutePathOf } from '../attachments/attachmentAbsolutePathOf';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly url: string;
  readonly isReachable: boolean;
};

type FilesParams = Pick<Params, 'get' | 'sessionId' | 'url'>;

type PathParams = Pick<Params, 'get' | 'sessionId'> & {
  readonly attachment: GoalAttachment | undefined;
};

const figmaFilePathOf = ({ get, sessionId, attachment }: PathParams): string | null => {
  if (attachment === undefined) {
    return null;
  }
  return (
    attachmentAbsolutePathOf({
      relPath: attachment.relPath,
      worktreeDir: get().sessionWorktrees[sessionId]?.[0] ?? null,
      scratchDir: get().sessionScratchDirs[sessionId] ?? null,
    }) ?? attachment.relPath
  );
};

const savedFilesOf = ({ get, sessionId, url }: FilesParams): FigmaFrameAccess | null => {
  const names = figmaFrameFileNamesOf({ url });
  if (names === null) {
    return null;
  }
  const saved = get().sessionAttachments[sessionId] ?? [];
  const image = saved.find((attachment) => attachment.fileName === names.image);
  const text = saved.find((attachment) => attachment.fileName === names.text);
  if (image === undefined && text === undefined) {
    return null;
  }
  return {
    kind: 'goodboy',
    imagePath: figmaFilePathOf({ get, sessionId, attachment: image }),
    textPath: figmaFilePathOf({ get, sessionId, attachment: text }),
  };
};

export const figmaFrameAccessOf = async ({
  get,
  sessionId,
  url,
  isReachable,
}: Params): Promise<FigmaFrameAccess> => {
  if (isReachable) {
    return { kind: 'tools' };
  }
  await get().loadGoalAttachments({ type: 'session', id: sessionId });
  const saved = savedFilesOf({ get, sessionId, url });
  if (saved !== null) {
    return saved;
  }
  const read = await get().readFigmaFrame({
    sessionId,
    url,
    isRetry: get().figmaReads[sessionId]?.phase === 'ready',
  });
  if (read?.phase === 'ready') {
    return savedFilesOf({ get, sessionId, url }) ?? { kind: 'blocked', reason: 'unreadable' };
  }
  if (read?.phase === 'blocked') {
    return { kind: 'blocked', reason: read.reason };
  }
  return { kind: 'blocked', reason: 'unreadable' };
};
