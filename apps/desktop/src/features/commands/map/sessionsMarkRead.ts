import type { SessionId, WorkspaceId } from '@goodboy/types';
import { sessionHasUnread } from '../../../store/slices/session-view/sessionHasUnread';
import type { AppStore } from '../../../store/store';
import type { TouchedId } from '../stepOutcome';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type MarkReadArgs = {
  readonly workspace?: WorkspaceId;
};

type UnreadParams = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

const NO_WORKSPACE = 'Open a workspace first.';

const unreadIdsOf = ({ state, workspaceId }: UnreadParams): ReadonlyArray<SessionId> =>
  state.sessions
    .filter((session) => session.workspaceId === workspaceId && session.archivedAt == null)
    .filter((session) => sessionHasUnread({ state, sessionId: session.id }))
    .map((session) => session.id);

export const SESSIONS_MARK_READ: AnyVoiceCommand = commandFromStoreWrite<MarkReadArgs>({
  command: {
    id: 'sessions.markRead',
    area: 'sessions',
    page: 'anywhere',
    args: { workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['segna tutte le sessioni come lette', 'segna tutto come letto'],
      en: ['mark all sessions as read', 'mark everything as read'],
    },
    pre: ({ args, state }) => {
      if (args.workspace === undefined) {
        return { reason: NO_WORKSPACE };
      }
      return unreadIdsOf({ state, workspaceId: args.workspace }).length === 0
        ? { reason: 'Every session is already read.' }
        : null;
    },
    describe: ({ args, state }) => {
      const count =
        args.workspace === undefined
          ? 0
          : unreadIdsOf({ state, workspaceId: args.workspace }).length;
      return count === 1 ? 'Mark 1 session as read' : `Mark ${count} sessions as read`;
    },
    run: async ({ args, env }) => {
      if (args.workspace === undefined) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      const state = env.getState();
      const sessionIds = unreadIdsOf({ state, workspaceId: args.workspace });
      try {
        await state.markSessionsRead({ sessionIds });
      } catch {
        return { isOk: false, reason: "Couldn't mark the sessions as read." };
      }
      return {
        isOk: true,
        touched: sessionIds.map((id): TouchedId => ({ kind: 'session', id })),
      };
    },
  },
});
