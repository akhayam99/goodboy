import { useMemo } from 'react';
import type { SessionId } from '@goodboy/types';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import type { RunGraph } from '../../../auto/graph/runGraphTypes';
import { useLeadWord } from '../../hooks/useLeadWord';
import { runMoodOf } from '../runMoodOf';
import { useKnownRequests } from '../useKnownRequests';
import { useLeadSpeech } from '../useLeadSpeech';
import { workEntriesOf } from '../workEntriesOf';
import type { WorkEntry } from '../workTypes';

type Params = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly graph: RunGraph;
};

export const useWorkEntries = ({ sessionId, view, graph }: Params): ReadonlyArray<WorkEntry> => {
  const { rootAgentId } = view.tree;
  const speech = useLeadSpeech({ agentId: rootAgentId });
  const known = useKnownRequests({ sessionId });
  const word = useLeadWord({ sessionId, rootAgentId, view });
  const mood = word === null ? 'over' : runMoodOf({ state: word.state });
  return useMemo(
    () => workEntriesOf({ view, graph, speech, known, mood }),
    [graph, known, mood, speech, view],
  );
};
