import { Play } from '@goodboy/ui/icons';
import { NAMES } from '../../../shared/utils/names';
import { openProviderConnect } from '../../providers/openProviderConnect';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import type { ActionDefinition } from '../types';
import type { AgentFacts } from './agent';

export const AGENT_CONTINUE_ACTION: ActionDefinition<AgentFacts> = {
  id: 'agent.continue',
  label: ({ facts }) =>
    facts.continueState === 'signed-out'
      ? `Connect ${PROVIDER_LABEL[facts.provider]}`
      : NAMES.continue,
  icon: Play,
  group: 'next',
  pendingLabel: () => 'Continuing…',
  when: ({ facts }) => facts.continueState !== 'none',
  run: async ({ facts, env }) => {
    const state = env.getState();
    if (facts.continueState === 'signed-out') {
      openProviderConnect({
        providerId: facts.provider,
        connection:
          state.providers.find((candidate) => candidate.id === facts.provider)?.connection ??
          'unknown',
      });
      return 'unchanged';
    }
    await state.continueStoppedAgent({ sessionId: facts.sessionId, agentId: facts.agent.id });
  },
};
