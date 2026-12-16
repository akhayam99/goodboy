import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { agentNameOf } from './agentNameOf';
import { askLabelOf } from './askLabelOf';
import { loadBlockedTranscripts } from './loadBlockedTranscripts';
import { openAskOfSession } from './openAskOfSession';
import { sessionLabelOf } from './sessionLabelOf';

type AllowArgs = {
  readonly session: SessionId;
  readonly request: string;
};

const ANSWERED = 'That request was already answered.';

export const LEAD_ALLOW: AnyVoiceCommand = commandFromStoreWrite<AllowArgs>({
  command: {
    id: 'lead.allow',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, request: { kind: 'ask' } },
    effect: 'permission',
    risk: 'confirm',
    undo: 'none',
    verb: 'Allow',
    keptNoun: 'permission',
    phrases: {
      it: ["dai l'ok al Lead", 'consenti', 'permetti', 'sì, fallo pure'],
      en: ['allow it', 'let the lead run that', 'approve the request', 'go ahead and run it'],
    },
    prepare: loadBlockedTranscripts,
    pre: ({ args, state }) =>
      openAskOfSession({ state, sessionId: args.session, toolUseId: args.request }) === null
        ? { reason: ANSWERED }
        : null,
    describe: ({ args, state }) => {
      const found = openAskOfSession({ state, sessionId: args.session, toolUseId: args.request });
      if (found === null) {
        return 'Allow the request';
      }
      const who = agentNameOf({ state, agentId: found.agentId });
      const forWho = who === null ? '' : ` for ${who}`;
      const where = sessionLabelOf({ state, sessionId: args.session });
      return `Allow ${askLabelOf({ ask: found.ask })}${forWho} in ${where}`;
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
      await env.getState().allowAndContinue({
        sessionId: args.session,
        agentId: found.agentId,
        toolUseId: found.ask.toolUseId,
        toolName: found.ask.toolName,
        input: found.ask.input,
        runId: found.ask.runId,
      });
      return { isOk: true, touched: [{ kind: 'agent', id: found.agentId }] };
    },
  },
});
