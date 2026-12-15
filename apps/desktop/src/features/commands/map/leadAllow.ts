import type { AgentId, SessionId } from '@goodboy/types';
import { openPermissionAsksOf } from '../../permissions/openPermissionAsksOf';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type AllowArgs = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly toolUseId: string;
};

type AskParams = {
  readonly state: AppStore;
  readonly agentId: AgentId;
  readonly toolUseId: string;
};

const openAskOf = ({ state, agentId, toolUseId }: AskParams) =>
  openPermissionAsksOf({
    events: state.transcripts[agentId] ?? [],
    turnState: state.agentTurnState[agentId],
  }).find((candidate) => candidate.toolUseId === toolUseId);

export const LEAD_ALLOW: AnyVoiceCommand = commandFromStoreWrite<AllowArgs>({
  command: {
    id: 'lead.allow',
    area: 'lead',
    page: 'anywhere',
    args: {
      sessionId: { kind: 'session' },
      agentId: { kind: 'agent' },
      toolUseId: { kind: 'choice' },
    },
    effect: 'permission',
    risk: 'confirm',
    undo: 'none',
    verb: 'Allow',
    pre: ({ args, state }) =>
      openAskOf({ state, agentId: args.agentId, toolUseId: args.toolUseId }) === undefined
        ? { reason: 'That request was already answered.' }
        : null,
    describe: ({ args, state }) => {
      const ask = openAskOf({ state, agentId: args.agentId, toolUseId: args.toolUseId });
      return ask === undefined ? 'Allow the request' : `Allow ${ask.toolName}`;
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      if (state.transcripts[args.agentId] === undefined) {
        await state.loadAgentTranscript(args.sessionId, args.agentId, { isSelecting: false });
      }
      const fresh = env.getState();
      const ask = openAskOf({ state: fresh, agentId: args.agentId, toolUseId: args.toolUseId });
      if (ask === undefined) {
        return { isOk: false, reason: 'That request was already answered.' };
      }
      await fresh.allowAndContinue({
        sessionId: args.sessionId,
        agentId: args.agentId,
        toolUseId: ask.toolUseId,
        toolName: ask.toolName,
        input: ask.input,
        runId: ask.runId,
      });
      return { isOk: true, touched: [{ kind: 'agent', id: args.agentId }] };
    },
  },
});
