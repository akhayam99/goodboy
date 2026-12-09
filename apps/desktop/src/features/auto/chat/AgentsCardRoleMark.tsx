import { ICON_SIZE, cn } from '@goodboy/ui';
import { agentKindPalette, type AgentKind } from '../../session/agent-kind';
import { AgentsCardMarkCell } from './AgentsCardMarkCell';

type Props = {
  readonly role: AgentKind;
};

export const AgentsCardRoleMark = ({ role }: Props) => {
  const palette = agentKindPalette({ kind: role });
  const Icon = palette.icon;
  return (
    <AgentsCardMarkCell className={palette.fg} dataAttributes={{ 'data-agents-role': role }}>
      <Icon size={ICON_SIZE.row} aria-hidden className={cn('shrink-0', palette.fg)} />
    </AgentsCardMarkCell>
  );
};
