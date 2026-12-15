import type { AgentId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';
import { sendVoiceMessage } from './sendVoiceMessage';

type MessageArgs = {
  readonly agent: AgentId;
  readonly text: string;
};

const GONE = "That agent isn't available.";

export const AGENT_MESSAGE: AnyVoiceCommand = commandFromStoreWrite<MessageArgs>({
  command: {
    id: 'agent.message',
    area: 'agents',
    page: 'anywhere',
    args: { agent: { kind: 'agent' }, text: { kind: 'text' } },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: ["scrivi all'implementer", 'manda un messaggio al reviewer'],
      en: ['tell the implementer', 'message the reviewer'],
    },
    pre: ({ args, state }) =>
      agentSessionOf({ state, agentId: args.agent }) === null
        ? { reason: GONE }
        : args.text.trim() === ''
          ? { reason: 'The message is empty.' }
          : null,
    describe: ({ args, state }) =>
      `Send to ${agentLabelOf({ state, agentId: args.agent })}: ${args.text.trim()}`,
    run: async ({ args, env }) => {
      const sessionId = agentSessionOf({ state: env.getState(), agentId: args.agent });
      return sessionId === null
        ? { isOk: false, reason: GONE }
        : sendVoiceMessage({
            env,
            sessionId,
            agentId: args.agent,
            text: args.text.trim(),
          });
    },
  },
});
