import { insertImportedTurnEvents, renameSession } from '@goodboy/db';
import { importedTurnEventsOf, type ImportedConversation } from '@goodboy/core/session-import';
import { isoNow } from '@goodboy/types/helpers';
import type { ProjectId, Session, SessionId, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../../shared/lib/db';
import { sessionPlace } from '../../navigation/place';
import { discardUncreatedSession } from '../discardUncreatedSession';
import { importedTitleOf } from './importedTitleOf';
import { sessionById } from '../sessionIndex';
import type { GetFn, SetFn } from '../types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export type ImportSessionParams = {
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly conversation: ImportedConversation;
  readonly returnToSessionId: SessionId | null;
};

export const importSession = ({ set, get }: Deps) => {
  return async ({
    workspaceId,
    projectId,
    conversation,
    returnToSessionId,
  }: ImportSessionParams): Promise<{ session: Session }> => {
    const { session } = await get().createSession({
      workspaceId,
      goal: importedTitleOf({ conversation }),
      omitGoalSlot: true,
      isGoalBranchIgnored: true,
      firstAgentKind: 'generic',
      ...(projectId !== null && { projectId }),
    });
    try {
      const agent = get().sessionPhaseRuns[session.id]?.[0];
      if (agent === undefined) {
        throw new Error('the imported session has no agent');
      }
      const importedAt = isoNow();
      const events = importedTurnEventsOf({ conversation, importedAt });
      await renameSession(tauriDatabase, session.id, session.goal, importedAt, true);
      await insertImportedTurnEvents({
        db: tauriDatabase,
        tool: conversation.tool,
        sourceSessionId: conversation.sourceSessionId,
        sessionId: session.id,
        agentId: agent.id,
        events,
        importedAtMs: Date.parse(importedAt),
      });
      set((state) => ({
        sessions: state.sessions.map((candidate) =>
          candidate.id === session.id
            ? { ...candidate, titleUserEdited: true, updatedAt: importedAt }
            : candidate,
        ),
        transcripts: { ...state.transcripts, [agent.id]: events },
      }));
      return { session };
    } catch (error) {
      await get()
        .deleteTask(session.id)
        .catch(() => discardUncreatedSession({ set, sessionId: session.id }));
      if (
        returnToSessionId !== null &&
        sessionById(get().sessions, returnToSessionId) !== undefined
      ) {
        get().navigate({ to: sessionPlace({ sessionId: returnToSessionId }) });
      }
      throw error;
    }
  };
};
