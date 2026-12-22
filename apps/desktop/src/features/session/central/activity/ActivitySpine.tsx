import { useCallback, useMemo, type ReactNode } from 'react';
import {
  ActivitySpine as SpineList,
  type ActivitySpineItem,
  type SpineMenuWrapParams,
} from '@goodboy/ui/run-spine';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { agentPlace } from '../../../../store/slices/navigation/place';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { openAgentStory } from '../../openAgentStory';
import { useTimelineOpen } from '../../hooks/useTimelineOpen';
import type { SpineEvent, SpineItem, SpineRun } from '../../timeline/sessionSpineTypes';
import { ActivityEventRow } from './ActivityEventRow';
import { ActivityFactRow } from './ActivityFactRow';
import { ActivityRunHead } from './ActivityRunHead';
import { ActivityRunMenu } from './ActivityRunMenu';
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
  readonly run: SpineRun;
};

type RunParams = {
  readonly run: SpineRun;
};

type StoryParams = {
  readonly run: SpineRun;
  readonly storyAgentId: string | null;
  readonly requestIndex?: number;
};

const OPEN_RUN = 'Open run';
const ANSWER = 'Answer';
const OPEN_AGENT = 'Open agent';
const OPEN_IN_GRAPH = 'Open in graph';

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

  const openStory = useCallback(
    ({ run, storyAgentId, requestIndex }: StoryParams) =>
      openAgentStory({
        sessionId,
        leadAgentId: brandId<AgentId>({ value: run.agentId }),
        storyAgentId: storyAgentId === null ? null : brandId<AgentId>({ value: storyAgentId }),
        ...(requestIndex === undefined ? {} : { requestIndex }),
      }),
    [sessionId],
  );

  const verbsOfEvent = useCallback(
    ({ event, run }: EventParams): ReactNode => {
      const { open } = event;
      if (open === null) {
        if (
          run.runKind !== 'lead' ||
          event.subjectAgentId === null ||
          event.subjectAgentId === run.agentId
        ) {
          return null;
        }
        const storyAgentId = event.subjectAgentId;
        return (
          <ActivityVerb label={OPEN_IN_GRAPH} onClick={() => openStory({ run, storyAgentId })} />
        );
      }
      if (open.kind === 'entry') {
        const target = targetOf({ entry: open.entry });
        return target === null ? null : <ActivityVerb label={target.label} onClick={target.open} />;
      }
      if (open.kind === 'request') {
        return (
          <ActivityVerb
            label={event.openLabel ?? OPEN_IN_GRAPH}
            onClick={() => openStory({ run, storyAgentId: null, requestIndex: open.requestIndex })}
          />
        );
      }
      return (
        <ActivityVerb
          label={event.openLabel ?? OPEN_AGENT}
          onClick={() => openAgent({ agentId: open.agentId })}
        />
      );
    },
    [openAgent, openStory, targetOf],
  );

  const actionOfEvent = useCallback(
    ({ event, run }: EventParams): ReactNode => {
      const { subjectAgentId } = event;
      if (event.answer === null || subjectAgentId === null) {
        return null;
      }
      return (
        <ActivityVerb
          isAnswer
          label={ANSWER}
          onClick={() =>
            run.runKind === 'lead'
              ? openStory({ run, storyAgentId: subjectAgentId })
              : openAgent({ agentId: subjectAgentId })
          }
        />
      );
    },
    [openAgent, openStory],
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
            action: actionOfEvent({ event, run: item }),
            verbs: event.answer === null ? verbsOfEvent({ event, run: item }) : null,
          })),
        };
      }),
    [actionOfEvent, items, onFocusAgent, targetOf, verbsOfEvent, verbsOfRun],
  );

  const withMenu = useCallback(
    ({ id, children }: SpineMenuWrapParams) => {
      const run = items.find((item) => item.kind === 'run' && item.id === id);
      return (
        <ActivityRunMenu
          sessionId={sessionId}
          agentId={run?.kind === 'run' ? run.agentId : null}
          runId={id}
        >
          {children}
        </ActivityRunMenu>
      );
    },
    [items, sessionId],
  );

  return (
    <SpineList
      label="Activity"
      items={spineItems}
      openIds={openIds}
      onToggle={toggle}
      withMenu={withMenu}
    />
  );
};
