import type { SessionId } from '@goodboy/types';
import { askReader } from '../../../shared/platform/askReader';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { onceLimitsOf } from '../../../store/slices/permissions/onceLimitsOf';
import { onceRefusalOf } from '../../../store/slices/permissions/onceRefusalOf';
import { agentNameOf } from './agentNameOf';
import { isAskReadWhole } from './isAskReadWhole';
import { askLabelOf } from './askLabelOf';
import { loadBlockedTranscripts } from './loadBlockedTranscripts';
import { openAskOfSession } from './openAskOfSession';
import { sessionLabelOf } from './sessionLabelOf';

type AllowArgs = {
  readonly session: SessionId;
  readonly request: string;
};

const ANSWERED = 'That request was already answered.';

const LOOK_AT_IT = 'That request is too long to say. Open it, look at all of it, then say allow.';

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
      it: ["dai l'ok al Lead", 'consenti', 'permetti'],
      en: ['allow it', 'let the lead run that', 'approve the request'],
    },
    prepare: loadBlockedTranscripts,
    pre: ({ args, state }) => {
      const found = openAskOfSession({ state, sessionId: args.session, toolUseId: args.request });
      if (found === null) {
        return { reason: ANSWERED };
      }
      const reason = onceRefusalOf({
        state,
        sessionId: args.session,
        agentId: found.agentId,
        toolName: found.ask.toolName,
        input: found.ask.input,
      });
      if (reason !== null) {
        return { reason };
      }
      return isAskReadWhole({ ask: found.ask }) ? null : { reason: LOOK_AT_IT };
    },
    describe: ({ args, state }) => {
      const found = openAskOfSession({ state, sessionId: args.session, toolUseId: args.request });
      if (found === null) {
        return 'Allow the request';
      }
      const who = agentNameOf({ state, agentId: found.agentId });
      const forWho = who === null ? '' : ` for ${who}`;
      const where = sessionLabelOf({ state, sessionId: args.session });
      const { ask, agentId } = found;
      const { isForTurn } = askReader().onceWordsOf({
        toolName: ask.toolName,
        input: ask.input,
        limits: onceLimitsOf({ state, sessionId: args.session, agentId, runId: ask.runId }),
      });
      const span = isForTurn ? ' until this turn ends' : '';
      return `Allow ${askLabelOf({ ask: found.ask })}${forWho} in ${where}${span}`;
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
      if (!isAskReadWhole({ ask: found.ask })) {
        return { isOk: false, reason: LOOK_AT_IT };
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
