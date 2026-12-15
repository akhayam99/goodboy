import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { leadAgentOf } from './leadAgentOf';
import { sendVoiceMessage } from './sendVoiceMessage';
import { sessionLabelOf } from './sessionLabelOf';

type SendArgs = {
  readonly session: SessionId;
  readonly text: string;
};

const NO_LEAD = 'This session has no Lead.';

export const LEAD_SEND: AnyVoiceCommand = commandFromStoreWrite<SendArgs>({
  command: {
    id: 'lead.send',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, text: { kind: 'text' } },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: ['chiedi al Lead', 'di al Lead di', 'scrivi al Lead'],
      en: ['tell the lead to', 'ask the lead', 'message the lead'],
    },
    pre: ({ args, state }) =>
      leadAgentOf({ state, sessionId: args.session }) === null
        ? { reason: NO_LEAD }
        : args.text.trim() === ''
          ? { reason: 'The message is empty.' }
          : null,
    describe: ({ args, state }) =>
      `Send to the Lead of ${sessionLabelOf({ state, sessionId: args.session })}: ${args.text.trim()}`,
    run: async ({ args, env }) => {
      const agentId = leadAgentOf({ state: env.getState(), sessionId: args.session });
      return agentId === null
        ? { isOk: false, reason: NO_LEAD }
        : sendVoiceMessage({
            env,
            sessionId: args.session,
            agentId,
            text: args.text.trim(),
          });
    },
  },
});
