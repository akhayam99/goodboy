import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { AgentArg } from './agentArg';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';

type RenameArgs = AgentArg & {
  readonly title: string;
};

const GONE = "That agent isn't available.";
const MAX_NAME_LENGTH = 80;

export const AGENT_RENAME: AnyVoiceCommand = commandFromStoreWrite<RenameArgs>({
  command: {
    id: 'agent.rename',
    area: 'agents',
    page: 'anywhere',
    args: { agent: { kind: 'agent' }, title: { kind: 'text' } },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'agent.rename' },
    restoredText: 'Agent name restored',
    phrases: {
      it: ["rinomina l'agente in revisore export", "chiama l'agente"],
      en: ['rename the agent to export reviewer', 'call this agent'],
    },
    pre: ({ args, state }) => {
      const title = args.title.trim();
      if (agentSessionOf({ state, agentId: args.agent }) === null) {
        return { reason: GONE };
      }
      if (title === '') {
        return { reason: 'Say the new name.' };
      }
      return title.length > MAX_NAME_LENGTH
        ? { reason: `The name is longer than ${MAX_NAME_LENGTH} characters.` }
        : null;
    },
    describe: ({ args, state }) =>
      `Rename ${agentLabelOf({ state, agentId: args.agent })} to ${args.title.trim()}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const sessionId = agentSessionOf({ state, agentId: args.agent });
      const previous = Object.values(state.sessionPhaseRuns)
        .flat()
        .find((agent) => agent.id === args.agent)?.name;
      if (sessionId === null || previous === undefined) {
        return { isOk: false, reason: GONE };
      }
      await state.renameAgent(sessionId, args.agent, args.title.trim());
      return {
        isOk: true,
        touched: [{ kind: 'agent', id: args.agent }],
        inverse: { args: { agent: args.agent, title: previous } },
      };
    },
  },
});
