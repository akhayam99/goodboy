import { Button } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { NAMES } from '../../../../../shared/utils/names';
import { useAppStore } from '../../../../../store';

type Props = {
  readonly message: string;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const MemoryNoteRow = ({ message, sessionId, agentId }: Props) => {
  const isLead = useAppStore(
    (state) =>
      sessionId !== null &&
      (state.sessionPhaseRuns[sessionId] ?? []).some(
        (agent) => agent.id === agentId && agent.kind === 'auto',
      ),
  );
  return (
    <p
      data-testid="transcript-memory-note"
      className="flex min-w-0 flex-wrap items-center gap-tight text-meta text-muted-foreground"
    >
      <span className="min-w-0">{message}</span>
      {!isLead || sessionId === null ? null : (
        <Button
          variant="quiet"
          size="xs"
          onClick={() =>
            useAppStore.getState().openDrawer({ kind: 'lead-notes', sessionId, payload: null })
          }
        >
          {NAMES.notes}
        </Button>
      )}
    </p>
  );
};
