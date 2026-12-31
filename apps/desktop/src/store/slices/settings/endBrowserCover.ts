import type { AutoLevel } from '@goodboy/core/auto';
import { listLiveSessionIds } from '@goodboy/db';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { isCoveredLevel } from '../../runtime/auto/browser/isCoveredLevel';
import { parseAutoLevelSetting } from '../../runtime/auto/level/parseAutoLevelSetting';

type Params = {
  readonly level: AutoLevel;
  readonly sessionId: SessionId | null;
  readonly workspaceId: WorkspaceId;
  readonly raw: string | null;
};

export const endBrowserCover = async ({
  level,
  sessionId,
  workspaceId,
  raw,
}: Params): Promise<void> => {
  if (isCoveredLevel({ level })) {
    return;
  }
  const own = parseAutoLevelSetting({ raw }).sessions;
  const sessionIds =
    sessionId === null
      ? (await listLiveSessionIds({ db: tauriDatabase, workspaceId })).filter(
          (id) => own[id] === undefined,
        )
      : [sessionId];
  if (sessionIds.length > 0) {
    await invokeCommand<null>('browser_cover_end', { args: { sessionIds } });
  }
};
