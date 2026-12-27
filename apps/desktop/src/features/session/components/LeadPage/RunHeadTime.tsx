import type { AgentId } from '@goodboy/types';
import { useAgentsTime } from '../../../auto/chat/hooks/useAgentsTime';
import { HeadDivider } from '../SessionHeadMeta/HeadDivider';

type Props = {
  readonly agentIds: ReadonlyArray<AgentId>;
};

export const RunHeadTime = ({ agentIds }: Props) => {
  const time = useAgentsTime({ agentIds });
  return time === '' ? null : (
    <>
      <HeadDivider />
      <span>{time}</span>
    </>
  );
};
