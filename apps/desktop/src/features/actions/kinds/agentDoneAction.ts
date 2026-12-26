import { CircleCheck } from '@goodboy/ui/icons';
import type { ActionDefinition } from '../types';
import type { AgentFacts } from './agent';
import { markLeadDone } from './markLeadDone';

type Params = {
  readonly facts: AgentFacts;
};

const isRestingLead = ({ facts }: Params): boolean =>
  facts.autoRest !== null && facts.autoRest.phase !== 'finished';

export const AGENT_DONE_ACTION: ActionDefinition<AgentFacts> = {
  id: 'agent.done',
  label: 'Mark done',
  icon: CircleCheck,
  group: 'act',
  isUndoable: true,
  readNeeds: ['record'],
  readingSlot: 'inline',
  when: ({ facts }) => facts.isClosable || isRestingLead({ facts }),
  run: async ({ facts, env }) => {
    if (isRestingLead({ facts })) {
      return markLeadDone({ facts, env });
    }
    await env.getState().setAgentDone(facts.sessionId, facts.agent.id);
    env.getState().undoable({
      isSilent: true,
      showToast: env.showToast,
      title: `${facts.name} done`,
      message: 'It stops waiting on you. Reopen it any time.',
      undo: async () => {
        await env.getState().clearAgentDone(facts.sessionId, facts.agent.id);
      },
    });
  },
};
