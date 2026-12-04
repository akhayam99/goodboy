import { Button } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { useAgentChangesOpen } from './hooks/useAgentChangesOpen';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly mountId: string | null;
  readonly changedPaths: ReadonlyArray<string>;
  readonly onOpen: (agentId: AgentId) => void;
};

export const AgentCardLinks = ({ sessionId, agentId, mountId, changedPaths, onOpen }: Props) => {
  const openDrawer = useAppStore((store) => store.openDrawer);
  const openChanges = useAgentChangesOpen({ sessionId, mountId, path: changedPaths[0] ?? null });
  return (
    <span className="flex shrink-0 items-center gap-1">
      <Button
        size="xs"
        variant="quiet"
        onClick={() => openDrawer({ kind: 'transcript', sessionId, payload: { agentId } })}
      >
        Transcript
      </Button>
      {changedPaths.length === 0 ? null : (
        <Button
          size="xs"
          variant="quiet"
          onClick={openChanges === null ? () => onOpen(agentId) : openChanges}
        >
          Changes
        </Button>
      )}
    </span>
  );
};
