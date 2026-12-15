import { useCallback, useMemo, type ReactNode } from 'react';
import { ActivitySpine as SpineList, type ActivitySpineItem } from '@goodboy/ui/run-spine';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { agentPlace } from '../../../../store/slices/navigation/place';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { useTimelineOpen } from '../../hooks/useTimelineOpen';
import type { SpineEvent, SpineItem, SpineRun } from '../../timeline/sessionSpineTypes';
import { ActivityEventRow } from './ActivityEventRow';
import { ActivityFactRow } from './ActivityFactRow';
import { ActivityRunHead } from './ActivityRunHead';
import { ActivityVerb } from './ActivityVerb';
import { useActivityOpenIds } from './hooks/useActivityOpenIds';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly sessionId: SessionId;
  readonly items: ReadonlyArray<SpineItem>;
  readonly forcedOpenIds: ReadonlyArray<string>;
  readonly onFocusAgent: (params: FocusParams) => void;
};

type AgentParams = {
  readonly agentId: string;
};

type EventParams = {
  readonly event: SpineEvent;
};

type RunParams = {
  readonly run: SpineRun;
};

const OPEN_RUN = 'Open run';
const ANSWER = 'Answer';
const OPEN_AGENT = 'Open agent';

export const ActivitySpine = ({ sessionId, items, forcedOpenIds, onFocusAgent }: Props) => {
  const targetOf = useTimelineOpen({ sessionId });
  const { openIds, toggle } = useActivityOpenIds({ items, forcedOpenIds });
  const openAgent = useCallback(
    ({ agentId }: AgentParams) =>
      useAppStore
        .getState()
        .navigate({ to: agentPlace({ sessionId, agentId: brandId<AgentId>({ value: agentId }) }) }),
    [sessionId],
  );

  const verbsOfEvent = useCallback(
    ({ event }: EventParams): ReactNode => {
      const { open } = event;
      if (open === null) {
        return null;
      }
      if (open.kind === 'entry') {
        const target = targetOf({ entry: open.entry });
        return target === null ? null : <ActivityVerb label={target.label} onClick={target.open} />;
      }
      return (
        <ActivityVerb
          label={event.openLabel ?? OPEN_AGENT}
          onClick={() => openAgent({ agentId: open.agentId })}
        />
      );
    },
    [openAgent, targetOf],
  );

  const actionOfEvent = useCallback(
    ({ event }: EventParams): ReactNode => {
      const { subjectAgentId } = event;
      if (event.answer === null || subjectAgentId === null) {
        return null;
      }
      return <ActivityVerb label={ANSWER} onClick={() => openAgent({ agentId: subjectAgentId })} />;
    },
    [openAgent],
  );

  const verbsOfRun = useCallback(
    ({ run }: RunParams): ReactNode => {
      const target = targetOf({ entry: run.entry });
      if (target === null) {
        return null;
      }
      const label = run.runKind === 'lead' ? OPEN_RUN : target.label;
      return <ActivityVerb label={label} onClick={target.open} />;
    },
    [targetOf],
  );

  const spineItems = useMemo(
    (): ReadonlyArray<ActivitySpineItem> =>
      items.map((item): ActivitySpineItem => {
        if (item.kind === 'day') {
          return item;
        }
        if (item.kind === 'fact') {
          const target = item.entry === null ? null : targetOf({ entry: item.entry });
          return {
            kind: 'fact',
            id: item.id,
            time: formatClock({ at: item.atMs }),
            content: <ActivityFactRow fact={item} onFocusAgent={onFocusAgent} />,
            ...(target === null
              ? {}
              : { verbs: <ActivityVerb label={target.label} onClick={target.open} /> }),
          };
        }
        return {
          kind: 'run',
          id: item.id,
          state: item.state,
          stateWord: item.stateWord,
          title: item.title,
          meta: <ActivityRunHead run={item} />,
          time: formatClock({ at: item.atMs }),
          isUnread: item.isUnread,
          verbs: verbsOfRun({ run: item }),
          events: item.events.map((event) => ({
            id: event.id,
            time: formatClock({ at: event.atMs }),
            tone: event.isAsk && event.answer !== null ? 'question' : event.tone,
            content: <ActivityEventRow event={event} onFocusAgent={onFocusAgent} />,
            action: actionOfEvent({ event }),
            verbs: verbsOfEvent({ event }),
          })),
        };
      }),
    [actionOfEvent, items, onFocusAgent, targetOf, verbsOfEvent, verbsOfRun],
  );

  return <SpineList label="Activity" items={spineItems} openIds={openIds} onToggle={toggle} />;
};
