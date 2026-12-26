import type { WorkspaceId } from '@goodboy/types';
import { liveSessionIdsOf } from '../../../store/runtime/live-work/liveSessionIdsOf';
import { stopWorkLabelOf } from '../../session/stopWorkLabelOf';
import { stopEverything } from '../../session/stopEverything';
import type { TouchedId } from '../stepOutcome';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type StopArgs = {
  readonly workspace?: WorkspaceId;
};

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
      stopWorkLabelOf({ state, workspaceId: args.workspace }) === null
        ? { reason: 'No agent is at work.' }
        : null,
    describe: ({ args, state }) =>
      stopWorkLabelOf({ state, workspaceId: args.workspace }) ?? 'Stop all agents',
    run: async ({ args, env }) => {
      const sessionIds = liveSessionIdsOf({ state: env.getState(), workspaceId: args.workspace });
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
