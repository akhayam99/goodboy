import type { AutoLevel } from '@goodboy/core/auto';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { tauriDatabase } from '../../../shared/lib/db';
import { writeAutoLevel } from '../../../store/runtime/auto/level/writeAutoLevel';

type Params = {
  readonly state: Pick<AppStore, 'changeAutoLevel' | 'loadWorkspaceValue'>;
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId;
  readonly level: AutoLevel | null;
};

export const restoreStartLevel = async ({
  state,
  workspaceId,
  sessionId,
  level,
}: Params): Promise<void> => {
  if (level !== null) {
    await state.changeAutoLevel({ workspaceId, sessionId, level });
    return;
  }
  await writeAutoLevel({ db: tauriDatabase, target: { sessionId }, level: null });
  await state.loadWorkspaceValue({ workspaceId, key: 'auto.level' });
};
