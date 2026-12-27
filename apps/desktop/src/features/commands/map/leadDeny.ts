import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { askLabelOf } from './askLabelOf';
import { loadBlockedTranscripts } from './loadBlockedTranscripts';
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
      request: { kind: 'ask' },
      reason: { kind: 'text', isOptional: true, ownWords: 'message' },
    },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['nega', 'rifiuta la richiesta', 'dì di no al Lead', 'no, non farlo'],
      en: ['deny that', 'say no to the lead', 'reject the request', "don't let it run that"],
    },
    prepare: loadBlockedTranscripts,
    pre: ({ args, state }) =>
      openAskOfSession({ state, sessionId: args.session, toolUseId: args.request }) === null
        ? { reason: ANSWERED }
        : null,
    confirmNow: ({ args, state }) => {
      const reason = args.reason?.trim() ?? '';
      if (reason === '') {
        return null;
      }
      const found = openAskOfSession({ state, sessionId: args.session, toolUseId: args.request });
      const what = found === null ? 'the request' : askLabelOf({ ask: found.ask });
      return { text: `Deny ${what} and tell the agent: ${reason}`, verb: 'Deny' };
    },
    describe: ({ args, state }) => {
      const found = openAskOfSession({ state, sessionId: args.session, toolUseId: args.request });
      return found === null ? 'Deny the request' : `Deny ${askLabelOf({ ask: found.ask })}`;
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
      const reason = args.reason?.trim() ?? '';
      await env.getState().denyWithReason({
        sessionId: args.session,
        agentId: found.agentId,
        toolUseId: found.ask.toolUseId,
        toolName: found.ask.toolName,
        runId: found.ask.runId,
        reason: reason === '' ? DEFAULT_REASON : reason,
      });
      return { isOk: true, touched: [{ kind: 'agent', id: found.agentId }] };
    },
  },
});
