import type { AutoLevel } from '@goodboy/core/auto';
import type { Session, SessionId, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { isCoveredLevel } from '../../runtime/auto/browser/isCoveredLevel';
import { parseAutoLevelSetting } from '../../runtime/auto/level/parseAutoLevelSetting';

type Params = {
  readonly level: AutoLevel;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId;
  readonly sessions: ReadonlyArray<Pick<Session, 'id' | 'workspaceId'>>;
  readonly raw: string | null;
};

export const endBrowserCover = async ({
  level,
  sessionId,
  workspaceId,
  sessions,
  raw,
}: Params): Promise<void> => {
  if (isCoveredLevel({ level })) {
    return;
  }
  const own = parseAutoLevelSetting({ raw }).sessions;
  const sessionIds =
    sessionId === null
      ? sessions
          .filter((session) => session.workspaceId === workspaceId && own[session.id] === undefined)
          .map(({ id }) => id)
      : [sessionId];
  if (sessionIds.length > 0) {
    await invokeCommand<null>('browser_cover_end', { args: { sessionIds } });
  }
};
