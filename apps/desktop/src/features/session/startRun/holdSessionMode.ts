import { stricterModeOf } from '@goodboy/core/permissions';
import type { ClaudePermissionMode, Session } from '@goodboy/types';
import { useAppStore } from '../../../store';

type Params = {
  readonly session: Session;
  readonly mode: ClaudePermissionMode | null;
};

export const holdSessionMode = async ({ session, mode }: Params): Promise<void> => {
  if (mode === null) {
    return;
  }
  const stricter = stricterModeOf({ modes: [session.permissionMode, mode] });
  if (stricter === session.permissionMode) {
    return;
  }
  await useAppStore.getState().setSessionPermissionMode(session.id, stricter);
};
