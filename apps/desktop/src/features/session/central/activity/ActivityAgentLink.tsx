import { Button, ICON_SIZE } from '@goodboy/ui';
import { agentKindPalette } from '../../agent-kind';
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
  const palette = part.role === null ? null : agentKindPalette({ kind: part.role });
  const Icon = part.isSubject && palette !== null ? palette.icon : null;
  const { agentId } = part;
  if (agentId === null) {
    return <span>{`${part.label} `}</span>;
  }
  return (
    <Button
      variant="quiet"
      size="xs"
      title={`Everything ${part.label} did`}
      onClick={() => onFocusAgent({ agentId, label: part.label })}
    >
      {Icon === null || palette === null ? null : (
        <Icon size={ICON_SIZE.control} weight="bold" aria-hidden className={palette.fg} />
      )}
      {part.label}
    </Button>
  );
};
