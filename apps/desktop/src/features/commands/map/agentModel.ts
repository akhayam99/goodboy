import type { AgentId } from '@goodboy/types';
import type { ObjectTarget } from '../../actions/types';
import { AGENT_KIND } from '../../actions/kinds/agent';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';
import { modelEntries } from '../resolve/entries/modelEntries';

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
  undo: { inverse: 'agent.model' },
  restoredText: 'Model switched back',
  phrases: {
    it: [
      "passa l'implementer a un modello più forte",
      'passa a un modello più economico',
      'cambia il modello del reviewer',
    ],
    en: [
      'switch the implementer to a stronger model',
      'switch the implementer to a cheaper model',
      'change the reviewer model',
    ],
  },
  target: ({ args, state }): ObjectTarget | null => {
    const sessionId = agentSessionOf({ state, agentId: args.agent });
    return sessionId === null ? null : { kind: 'agent', sessionId, agentId: args.agent };
  },
  choice: ({ args }) => args.model,
  describe: ({ args, state }) => {
    const label =
      modelEntries({ state, agentId: args.agent }).find((entry) => entry.value === args.model)
        ?.label ?? 'another model';
    return `Switch ${agentLabelOf({ state, agentId: args.agent })} to ${label}`;
  },
  touched: ({ args }) => [{ kind: 'agent', id: args.agent }],
  inverseArgs: ({ args, before }): ResolvedArgs | null => {
    const current = modelEntries({ state: before, agentId: args.agent }).find(
      (entry) => entry.isCurrent === true,
    );
    return current === undefined ? null : { agent: args.agent, model: current.value };
  },
});
