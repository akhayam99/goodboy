import { useMemo } from 'react';
import { SelectableRow, TruncatedText } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { autoTreeWordOf } from '../../../auto/autoTreeWordOf';
import { autoRunTitleOf } from '../../autoRunTitleOf';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly onClose: () => void;
};

export const LeadRunMenu = ({ sessionId, agentId, onClose }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const runs = useMemo(() => {
    const state = useAppStore.getState();
    return (state.autoTreeViews[sessionId] ?? []).map((view) => {
      const rootId = view.tree.rootAgentId;
      return {
        id: rootId,
        title: autoRunTitleOf({ state, sessionId, agentId: rootId }) ?? 'Lead',
        word: autoTreeWordOf({ view, rootTurn: state.agentTurnState[rootId] ?? null }).word,
      };
    });
  }, [sessionId]);
  return (
    <div role="group" aria-label="Runs" className="flex flex-col gap-0.5 p-1">
      {runs.map((run) => (
        <SelectableRow
          key={run.id}
          selected={run.id === agentId}
          ariaCurrent={run.id === agentId ? 'true' : undefined}
          onClick={() => {
            navigate({ to: { at: 'agent', sessionId, agentId: run.id } });
            onClose();
          }}
        >
          <span className="flex min-w-0 flex-1 items-baseline gap-3 px-2 py-1">
            <TruncatedText className="min-w-0 flex-1 truncate">{run.title}</TruncatedText>
            <span className="shrink-0 text-meta text-muted-foreground">{run.word}</span>
          </span>
        </SelectableRow>
      ))}
    </div>
  );
};
