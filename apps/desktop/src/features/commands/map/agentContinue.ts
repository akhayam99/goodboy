import type { AgentId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';
import { stopOrContinueAgent } from './stopOrContinueAgent';

type ContinueArgs = {
  readonly agent: AgentId;
};

const GONE = "That agent isn't available.";

export const AGENT_CONTINUE: AnyVoiceCommand = commandFromStoreWrite<ContinueArgs>({
  command: {
    id: 'agent.continue',
    area: 'agents',
    page: 'anywhere',
    args: { agent: { kind: 'agent' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ["riprendi l'implementer", 'fai continuare il reviewer'],
      en: ['continue the implementer', 'resume the reviewer'],
    },
    pre: ({ args, state }) =>
      agentSessionOf({ state, agentId: args.agent }) === null ? { reason: GONE } : null,
    describe: ({ args, state }) => `Continue ${agentLabelOf({ state, agentId: args.agent })}`,
    run: async ({ args, env }) => {
      const sessionId = agentSessionOf({ state: env.getState(), agentId: args.agent });
      return sessionId === null
        ? { isOk: false, reason: GONE }
        : stopOrContinueAgent({ env, sessionId, agentId: args.agent, kind: 'continueAgent' });
    },
  },
});
