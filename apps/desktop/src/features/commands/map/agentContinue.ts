import type { AgentId } from '@goodboy/types';
import { agentStateOf } from '../../companion/actions/targets';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';
import { seenTextOf } from './seenTextOf';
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
      it: ["riprendi l'implementer", 'fai continuare il reviewer', 'fai ripartire il reviewer'],
      en: ['continue the implementer', 'resume the reviewer'],
    },
    pre: ({ args, state }) =>
      agentSessionOf({ state, agentId: args.agent }) === null ? { reason: GONE } : null,
    seen: ({ args, state }): ResolvedArgs => {
      const sessionId = agentSessionOf({ state, agentId: args.agent });
      return sessionId === null
        ? {}
        : { agentState: agentStateOf({ store: state, sessionId, agentId: args.agent }) };
    },
    describe: ({ args, state }) => `Continue ${agentLabelOf({ state, agentId: args.agent })}`,
    run: async ({ args, env, seen, key }) => {
      const sessionId = agentSessionOf({ state: env.getState(), agentId: args.agent });
      return sessionId === null
        ? { isOk: false, reason: GONE }
        : stopOrContinueAgent({
            env,
            sessionId,
            agentId: args.agent,
            kind: 'continueAgent',
            seenState: seenTextOf({ seen, name: 'agentState' }),
            key,
          });
    },
  },
});
