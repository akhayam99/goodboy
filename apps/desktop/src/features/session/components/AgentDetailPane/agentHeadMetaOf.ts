import type { Agent } from '@goodboy/types';

type Params = {
  readonly agent: Agent;
};

export const agentHeadMetaOf = ({ agent }: Params): string | null => {
  const parts = [agent.branch, agent.modelOverride].filter(
    (part): part is string => part !== undefined && part !== '',
  );
  return parts.length === 0 ? null : parts.join(' · ');
};
