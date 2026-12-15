import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { openAskOfSession } from './openAskOfSession';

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
    args: { session: { kind: 'session' }, request: { kind: 'choice' } },
    effect: 'permission',
    risk: 'confirm',
    undo: 'none',
    verb: 'Allow',
    phrases: {
      it: ["dai l'ok al Lead", 'consenti', 'permetti'],
      en: ['allow it', 'let the lead run that', 'approve the request'],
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
      return found === null ? 'Allow the request' : `Allow ${found.ask.toolName}`;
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
