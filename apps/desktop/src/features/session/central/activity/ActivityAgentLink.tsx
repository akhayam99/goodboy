import { Button } from '@goodboy/ui';
import type { SpinePart } from '../../timeline/sessionSpineTypes';

type AgentPart = Extract<SpinePart, { kind: 'agent' }>;

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly part: AgentPart;
  readonly onFocusAgent: (params: FocusParams) => void;
};

export const ActivityAgentLink = ({ part, onFocusAgent }: Props) => {
  const { agentId, label } = part;
  if (agentId === null) {
    return <span>{`${label} `}</span>;
  }
  return (
    <Button
      variant="quiet"
      size="word"
      title={`Everything ${label} did`}
      onClick={() => onFocusAgent({ agentId, label })}
    >
      {label}
    </Button>
  );
};
