import type { SessionId, WorkspaceId } from '@goodboy/types';
import { liveAgentCountIn } from '../../../store/runtime/live-work/liveAgentCountIn';
import { liveAgentsOf } from '../../../store/runtime/live-work/liveAgentsOf';
import type { AppStore } from '../../../store/store';
import { stopAgentsLabelOf } from '../../session/stopAgentsLabelOf';
import { stopEverything } from '../../session/stopEverything';
import type { TouchedId } from '../stepOutcome';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type StopArgs = {
  readonly workspace?: WorkspaceId;
};

type LiveParams = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | undefined;
};

const liveIdsOf = ({ state, workspaceId }: LiveParams): ReadonlyArray<SessionId> =>
  state.sessions
    .filter((session) => session.workspaceId === workspaceId && session.archivedAt == null)
    .filter((session) => liveAgentsOf({ state, sessionId: session.id }).length > 0)
    .map((session) => session.id);

const liveAgentCountOf = ({ state, workspaceId }: LiveParams): number =>
  liveAgentCountIn({ state, sessionIds: liveIdsOf({ state, workspaceId }) });

export const SESSION_STOP_EVERYTHING: AnyVoiceCommand = commandFromStoreWrite<StopArgs>({
  command: {
    id: 'session.stopEverything',
    area: 'sessions',
    page: 'anywhere',
    args: { workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true } },
    effect: 'write',
    risk: 'confirm',
    verb: 'Stop',
    undo: 'toast',
    phrases: {
      it: ['ferma tutto', 'stoppa tutti gli agenti'],
      en: ['stop everything', 'stop all agents'],
      es: ['para todo', 'para todos los agentes'],
    },
    pre: ({ args, state }) =>
      liveAgentCountOf({ state, workspaceId: args.workspace }) === 0
        ? { reason: 'No agent is at work.' }
        : null,
    describe: ({ args, state }) =>
      stopAgentsLabelOf({ count: liveAgentCountOf({ state, workspaceId: args.workspace }) }),
    run: async ({ args, env }) => {
      const sessionIds = liveIdsOf({ state: env.getState(), workspaceId: args.workspace });
      const { stopped, stillRunning } = await stopEverything({
        getState: env.getState,
        sessionIds,
        showToast: env.showToast,
      });
      if (stopped === 0 && stillRunning > 0) {
        return { isOk: false, reason: "The agents didn't stop." };
      }
      return {
        isOk: true,
        touched: sessionIds.map((id): TouchedId => ({ kind: 'session', id })),
      };
    },
  },
});
