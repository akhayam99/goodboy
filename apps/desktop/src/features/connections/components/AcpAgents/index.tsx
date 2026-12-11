import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { CustomSection } from '../CustomSection';
import { AcpAgentRow } from './AcpAgentRow';

export const AcpAgents = () => {
  const agents = useAppStore((state) => state.acpAgents);
  if (agents.length === 0) {
    return null;
  }

  return (
    <CustomSection
      label={NAMES.customAgents}
      description="Any agent that speaks the Agent Client Protocol"
    >
      <ul className="flex flex-col gap-tight">
        {agents.map((agent) => (
          <AcpAgentRow key={agent.id} agent={agent} />
        ))}
      </ul>
    </CustomSection>
  );
};
