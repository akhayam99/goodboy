import { useMemo } from 'react';
import type { Agent } from '@goodboy/types';
import { useAppStore, useTranscript } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { TranscriptInsertion } from '../../../../../shared/types/transcriptInsertion';
import { reduceTranscript } from '../../../../chat/utils/transcript-items';
import { traceNowOf } from '../../trace/traceNowOf';
import { traceSegmentsOf } from '../../trace/traceSegmentsOf';
import { AutoLiveRowView } from '../../AutoLiveRowView';
import { autoLiveRowOf } from '../../autoLiveRowOf';

type Params = {
  readonly agent: Agent;
  readonly view: AutoTreeView | null;
};

export const useAutoLiveRow = ({ agent, view }: Params): TranscriptInsertion | null => {
  const rootTurn = useAppStore((state) => state.agentTurnState[agent.id] ?? null);
  const events = useTranscript(agent.id);
  const lastItem = useMemo(() => reduceTranscript(events).at(-1), [events]);
  return useMemo(() => {
    if (view === null) {
      return null;
    }
    const progress = traceNowOf({ segments: traceSegmentsOf({ view }) })?.progress ?? null;
    const facts = autoLiveRowOf({
      view,
      rootTurn,
      rootAgent: agent,
      lastItem,
      project: null,
      progress,
    });
    if (facts === null) {
      return null;
    }
    return {
      key: `auto-live-${view.tree.id}`,
      beforeMs: null,
      node: <AutoLiveRowView facts={facts} />,
    };
  }, [view, rootTurn, agent, lastItem]);
};
