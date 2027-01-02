import { useMemo } from 'react';
import type { Agent } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useTranscript } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { TranscriptInsertion } from '../../../../../shared/types/transcriptInsertion';
import { reduceTranscript } from '../../../../chat/utils/transcript-items';
import { isRunAskingOf } from '../../../isRunAskingOf';
import { AutoLiveRowView } from '../../AutoLiveRowView';
import { autoLiveRowOf } from '../../autoLiveRowOf';
import { takenTurnsOf } from '../../takenTurnsOf';

type Params = {
  readonly agent: Agent;
  readonly view: AutoTreeView | null;
};

export type AutoLiveRow = Readonly<{
  phrase: string | null;
  insertion: TranscriptInsertion;
}>;

export const useAutoLiveRow = ({ agent, view }: Params): AutoLiveRow | null => {
  const rootTurn = useAppStore((state) => state.agentTurnState[agent.id] ?? null);
  const queue = useAppStore((state) => state.agentQueue?.[agent.id]);
  const isPromptTaken = takenTurnsOf({ queue: queue ?? [], view }).length > 0;
  const isRunAsking = useAppStore(
    (state) =>
      view !== null &&
      isRunAskingOf({
        view,
        turnOf: ({ agentId }) => state.agentTurnState[agentId],
        questions: state.sessionOpenQuestions?.[agent.sessionId] ?? EMPTY_ARRAY,
      }),
  );
  const events = useTranscript(agent.id);
  const lastItem = useMemo(() => reduceTranscript(events).at(-1), [events]);
  return useMemo(() => {
    if (view === null) {
      return null;
    }
    const facts = autoLiveRowOf({
      view,
      rootTurn,
      rootAgent: agent,
      lastItem,
      project: null,
      isPromptTaken,
      isRunAsking,
    });
    return {
      phrase: facts?.phrase ?? null,
      insertion: {
        key: `auto-live-${view.tree.id}`,
        beforeMs: null,
        node: facts === null ? null : <AutoLiveRowView facts={facts} />,
      },
    };
  }, [view, rootTurn, agent, lastItem, isPromptTaken, isRunAsking]);
};
