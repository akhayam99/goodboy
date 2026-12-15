import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { openAskOfSession } from './openAskOfSession';

type DenyArgs = {
  readonly session: SessionId;
  readonly request: string;
  readonly reason?: string;
};

const ANSWERED = 'That request was already answered.';

const DEFAULT_REASON = 'Denied by voice.';

export const LEAD_DENY: AnyVoiceCommand = commandFromStoreWrite<DenyArgs>({
  command: {
    id: 'lead.deny',
    area: 'lead',
    page: 'anywhere',
    args: {
      session: { kind: 'session' },
      request: { kind: 'choice' },
      reason: { kind: 'text', isOptional: true },
    },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['nega', 'rifiuta la richiesta', 'dì di no al Lead'],
      en: ['deny that', 'say no to the lead', 'reject the request'],
    },
    pre: ({ args, state }) =>
      openAskOfSession({ state, sessionId: args.session, toolUseId: args.request }) === null
        ? { reason: ANSWERED }
        : null,
    describe: ({ args, state }) => {
      const found = openAskOfSession({
        state,
        sessionId: args.session,
        toolUseId: args.request,
      });
      return found === null ? 'Deny the request' : `Deny ${found.ask.toolName}`;
    },
    run: async ({ args, env }) => {
      const found = openAskOfSession({
        state: env.getState(),
        sessionId: args.session,
        toolUseId: args.request,
      });
      if (found === null) {
        return { isOk: false, reason: ANSWERED };
      }
      await env.getState().denyWithReason({
        sessionId: args.session,
        agentId: found.agentId,
        toolUseId: found.ask.toolUseId,
        toolName: found.ask.toolName,
        runId: found.ask.runId,
        reason: args.reason ?? DEFAULT_REASON,
      });
      return { isOk: true, touched: [{ kind: 'agent', id: found.agentId }] };
    },
  },
});
