import type { AgentId } from '@goodboy/types';
import { sendSequenceOf } from '../../companion/actions/sendSequence';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';
import { seenTextOf } from './seenTextOf';
import { sendVoiceMessage } from './sendVoiceMessage';

type MessageArgs = {
  readonly agent: AgentId;
  readonly text: string;
  readonly note?: string;
};

const GONE = "That agent isn't available.";

export const AGENT_MESSAGE: AnyVoiceCommand = commandFromStoreWrite<MessageArgs>({
  command: {
    id: 'agent.message',
    area: 'agents',
    page: 'anywhere',
    args: {
      agent: { kind: 'agent' },
      text: { kind: 'text', ownWords: 'message' },
      note: { kind: 'text', isOptional: true },
    },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: [
        "scrivi all'implementer",
        'manda un messaggio al reviewer',
        "di' al reviewer di ricontrollare la guardia",
        "di' all'implementer di committare",
      ],
      en: [
        'tell the implementer',
        'message the reviewer',
        'tell the reviewer to check the guard again',
        'tell the implementer to commit',
      ],
    },
    pre: ({ args, state }) => {
      if (agentSessionOf({ state, agentId: args.agent }) === null) {
        return { reason: GONE };
      }
      return args.text.trim() === '' ? { reason: 'The message is empty.' } : null;
    },
    seen: ({ args }) => ({ sendSequence: sendSequenceOf({ agentId: args.agent }) }),
    describe: ({ args, state }) =>
      `Send to ${agentLabelOf({ state, agentId: args.agent })}: ${args.text.trim()}`,
    run: async ({ args, env, seen, key }) => {
      const sessionId = agentSessionOf({ state: env.getState(), agentId: args.agent });
      return sessionId === null
        ? { isOk: false, reason: GONE }
        : sendVoiceMessage({
            env,
            sessionId,
            agentId: args.agent,
            text: args.text.trim(),
            seenVersion: seenTextOf({ seen, name: 'sendSequence' }),
            key,
          });
    },
  },
});
