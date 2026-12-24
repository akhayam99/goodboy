import { useMemo } from 'react';
import type { AgentId, ProviderRunId, SessionId, TurnEvent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { chosenAgentRouting } from '../../../../store/slices/turn/agentRouting/chosenAgentRouting';
import type { ExecutedAgentRouting } from '../../../../store/slices/turn/executedAgentRouting';
import { foldProviderMoves, type MoveTarget } from '../../providerMoves/foldProviderMoves';
import { reduceTranscript, type TranscriptItem } from '../../utils/transcript-items';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly events: ReadonlyArray<TurnEvent>;
};

type MovedParams = {
  readonly agentId: AgentId | null;
  readonly views: ReadonlyArray<AutoTreeView>;
};

const NO_VIEWS: ReadonlyArray<AutoTreeView> = [];
const NO_RUN_IDS: ReadonlyArray<ProviderRunId> = [];
const NO_ROUTINGS: Readonly<Record<ProviderRunId, ExecutedAgentRouting>> = {};

const movedToOf = ({ agentId, views }: MovedParams): MoveTarget | null => {
  if (agentId === null) {
    return null;
  }
  const moved = views
    .flatMap((view) => view.delegations)
    .filter(
      ({ routing }) => Array.isArray(routing['failovers']) && routing['failovers'].length > 0,
    );
  const { providerOverride, modelOverride } = chosenAgentRouting({
    agent: { id: agentId },
    delegations: moved,
  });
  return providerOverride === undefined
    ? null
    : { provider: providerOverride, model: modelOverride ?? null };
};

export const useTranscriptItems = ({
  sessionId,
  agentId,
  events,
}: Params): ReadonlyArray<TranscriptItem> => {
  const views = useAppStore((state) => state.autoTreeViews[sessionId] ?? NO_VIEWS);
  const runHistory = useAppStore((state) =>
    agentId === null ? NO_RUN_IDS : (state.agentRunHistory[agentId] ?? NO_RUN_IDS),
  );
  const routings = useAppStore((state) =>
    agentId === null ? NO_ROUTINGS : (state.runRouting[agentId] ?? NO_ROUTINGS),
  );
  const items = useMemo(() => reduceTranscript(events), [events]);
  return useMemo(
    () =>
      foldProviderMoves({ items, runHistory, routings, movedTo: movedToOf({ agentId, views }) }),
    [agentId, items, routings, runHistory, views],
  );
};
