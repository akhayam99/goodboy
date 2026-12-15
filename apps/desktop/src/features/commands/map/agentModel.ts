import type { AgentId } from '@goodboy/types';
import type { ObjectTarget } from '../../actions/types';
import { AGENT_KIND } from '../../actions/kinds/agent';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';

type ModelArgs = {
  readonly agent: AgentId;
  readonly model: string;
};

export const AGENT_MODEL: AnyVoiceCommand = commandFromAction<ModelArgs>({
  actions: AGENT_KIND.actions,
  actionId: 'agent.model',
  area: 'agents',
  page: 'anywhere',
  args: { agent: { kind: 'agent' }, model: { kind: 'model' } },
  effect: 'write',
  undo: 'none',
  phrases: {
    it: ["passa l'implementer a un modello più forte", 'cambia il modello del reviewer'],
    en: ['switch the implementer to a stronger model', 'change the reviewer model'],
  },
  target: ({ args, state }): ObjectTarget | null => {
    const sessionId = agentSessionOf({ state, agentId: args.agent });
    return sessionId === null ? null : { kind: 'agent', sessionId, agentId: args.agent };
  },
  choice: ({ args }) => args.model,
  describe: ({ args, state }) =>
    `Switch ${agentLabelOf({ state, agentId: args.agent })} to ${args.model}`,
  touched: ({ args }) => [{ kind: 'agent', id: args.agent }],
});
