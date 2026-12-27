import { findImportedSession as findImportedSessionRow } from '@goodboy/db';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { SessionImportTool } from '@goodboy/types/session-import';
import { tauriDatabase } from '../../../../shared/lib/db';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly tool: SessionImportTool;
  readonly sourceSessionId: string;
};

export const findImportedSession = ({
  workspaceId,
  tool,
  sourceSessionId,
}: Params): Promise<SessionId | null> =>
  findImportedSessionRow({ db: tauriDatabase, workspaceId, tool, sourceSessionId });
