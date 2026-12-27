import type { ReactNode } from 'react';
import type { AgentId } from '@goodboy/types';
import { useAgentsTime } from './hooks/useAgentsTime';

type Props = {
  readonly agentIds: ReadonlyArray<AgentId>;
  readonly lead: ReactNode;
};

export const AgentsTime = ({ agentIds, lead }: Props) => {
  const time = useAgentsTime({ agentIds });
  return time === '' ? null : (
    <>
      {lead}
      <span>{time}</span>
    </>
  );
};
