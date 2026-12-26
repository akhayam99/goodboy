import { useMemo } from 'react';
import { PaneShell, ScrollFade, Skeleton } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { formatIntl } from '../../../shared/utils/time/formatIntl';
import { PageGuideButton } from '../../help/PageGuideButton';
import { BoardFactsFrame } from '../../workspace/cardSurfaces';
import { AtWork } from '../AtWork';
import { HomeSentence } from '../HomeSentence';
import { HomeSkeleton } from '../HomeSkeleton';
import { useHomeModel } from '../hooks/useHomeModel';
import { useWaitingQueue } from '../hooks/useWaitingQueue';
import { LaterToday } from '../LaterToday';
import { LimitBlock } from '../LimitBlock';
import { whereYouWereOf } from '../model/whereYouWereOf';
import { OpenBlock } from '../OpenBlock';
import { StartNext } from '../StartNext';
import { Trace } from '../Trace';
import { WhereYouWere } from '../WhereYouWere';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const HomeDesk = ({ workspaceId }: Props) => {
  const model = useHomeModel({ workspaceId });
  const { now, waiting, ready, running, isOut, outages, trace, traceRead } = model;
  const entries = useMemo(() => [...waiting, ...ready], [ready, waiting]);
  const { open, rest, ready: merges, pull } = useWaitingQueue({ items: entries, isLimit: isOut });
  const openSession = useAppStore((state) =>
    open === null ? null : (sessionById(state.sessions, open.sessionId) ?? null),
  );
  const where = useMemo(() => whereYouWereOf({ state: useAppStore.getState() }), []);
  const isQuiet = open === null && !isOut;
  const isWhereShown = !isQuiet && where !== null && where.sessionId !== open?.sessionId;
  return (
    <PaneShell
      page="home"
      scroll="body"
      title={
        model.isLoading ? (
          <Skeleton className="h-6 w-80 rounded-md" />
        ) : (
          <HomeSentence parts={model.sentence} />
        )
      }
      description={
        <span className="flex min-w-0 items-center gap-tight">
          <span className="shrink-0">
            {formatIntl({
              at: now,
              options: { weekday: 'long', day: 'numeric', month: 'long' },
            })}
          </span>
          {isWhereShown ? <WhereYouWere where={where} /> : null}
        </span>
      }
      guide={<PageGuideButton />}
    >
      <ScrollFade viewportClassName="@container flex flex-col gap-section pb-section">
        <BoardFactsFrame workspaceId={workspaceId}>
          {model.isLoading ? (
            <HomeSkeleton />
          ) : isQuiet ? (
            <StartNext workspaceId={workspaceId} where={where} />
          ) : (
            <OpenBlock
              open={open}
              session={openSession}
              rest={rest}
              ready={merges}
              front={isOut ? <LimitBlock outages={outages} now={now} /> : null}
              now={now}
              onPull={({ item }) => pull({ sessionId: item.sessionId })}
            />
          )}
        </BoardFactsFrame>
        {model.hasSessions ? (
          <div className="grid min-w-0 gap-section @3xl:grid-cols-2">
            {running.length === 0 ? null : <AtWork sessions={running} now={now} />}
            <LaterToday ahead={model.ahead} calendar={model.calendar} now={now} />
          </div>
        ) : null}
        <Trace
          rows={trace}
          since={model.since}
          isFailed={traceRead.status === 'failed'}
          onRetry={traceRead.retry}
          now={now}
        />
      </ScrollFade>
    </PaneShell>
  );
};
