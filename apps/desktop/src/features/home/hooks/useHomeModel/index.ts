import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { OpenQuestion, Session, SessionStageInfo, WorkspaceId } from '@goodboy/types';
import { useAppStore, useSessions } from '../../../../store';
import { waitingLendsOf } from '../../../../store/slices/browser-lend/waitingLendsOf';
import { stageInfosOf } from '../../../../store/slices/session-view/stageInfosOf';
import { readWorkspaceTrace } from '../../../../store/slices/workspaces/readWorkspaceTrace';
import { useNow } from '../../../../shared/hooks/useNow';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { dayStartOf } from '../../../calendar/dayStartOf';
import { formatLimitReset } from '../../../providers/limits/formatLimitReset';
import { useNeedsYou } from '../../../workspace/cardSurfaces';
import { aheadOf } from '../../model/aheadOf';
import { homeSentenceOf } from '../../model/homeSentenceOf';
import { providerReturnsOf, type ProviderReturn } from '../../model/providerReturnsOf';
import { sinceOf } from '../../model/sinceOf';
import { traceOf } from '../../model/traceOf';
import { waitingHeadlineOf } from '../../model/waitingHeadlineOf';
import { waitingOf, type WaitingItem } from '../../model/waitingOf';
import { nextMeetingsOf } from '../../reads/nextMeetingsOf';
import { useHomeRead } from '../useHomeRead';
import { useNextUpEvents } from '../useNextUpEvents';
import { useProviderOutages } from '../useProviderOutages';
import { useTranscriptsToFinish } from '../useTranscriptsToFinish';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type ItemParams = {
  readonly session: Session;
  readonly info: SessionStageInfo;
};

const CLOCK_MS = 60_000;
const TRACE_READ_MS = 5 * CLOCK_MS;
const MEETING_LIMIT = 24;
const TRANSCRIPT_LIMIT = 24;
const NO_RETURNS: ReadonlyArray<ProviderReturn> = [];
const NO_QUESTION: OpenQuestion | null = null;

const readyItemOf = ({ session, info }: ItemParams): ReadonlyArray<WaitingItem> =>
  info.stage === 'attention' && info.attention === 'pr-approved'
    ? [
        {
          sessionId: session.id,
          reason: 'pr-approved',
          headline: waitingHeadlineOf({
            reason: 'pr-approved',
            info,
            question: NO_QUESTION,
            lend: null,
          }),
          title: sessionTitle({ session }),
          since: info.attentionSince ?? null,
        },
      ]
    : [];

export const useHomeModel = ({ workspaceId }: Params) => {
  const now = useNow(CLOCK_MS);
  const today = dayStartOf({ at: now });
  const sessions = useSessions();
  const { running } = useNowSessions({});
  const infos = useAppStore((state) => stageInfosOf({ state, sessions }));
  const { cards } = useNeedsYou({ sessions, infos });
  const questions = useAppStore(
    useShallow((state) => cards.map((card) => state.sessionOpenQuestions[card.sessionId])),
  );
  const lends = useAppStore(
    useShallow((state) => cards.map((card) => state.browserLends[card.sessionId])),
  );
  const isLoading = useAppStore(
    (state) => !state.boardReady || state.switchingToWorkspaceId != null,
  );
  const hasFactsFailed = useAppStore((state) => state.workspaceFactsError !== null);
  const roles = useAppStore((state) => state.calendarRoles);
  const reminders = useAppStore((state) => state.captureEntries);
  const calendar = useNextUpEvents({ today });
  const { outages, isOut } = useProviderOutages({ workspaceId, now });
  const since = useMemo(() => sinceOf({ now }), [now]);
  const traceRead = useHomeRead({
    load: () => readWorkspaceTrace({ workspaceId, sinceMs: since.atMs }),
    failureTitle: "Couldn't read what happened",
    coalesceKey: 'home-trace',
    reloadKey: `${workspaceId}:${since.atMs}:${Math.floor(now / TRACE_READ_MS)}`,
  });
  const transcripts = useTranscriptsToFinish({ limit: TRANSCRIPT_LIMIT });

  const waiting = useMemo(() => {
    const byId = new Map(sessions.map((session): [string, Session] => [session.id, session]));
    return waitingOf({
      items: cards.flatMap((card, index): ReadonlyArray<WaitingItem> => {
        const session = byId.get(card.sessionId);
        const info = infos[card.sessionId];
        if (session === undefined || info === undefined) {
          return [];
        }
        const { reason, questionId, since: waitsSince } = card.move;
        return [
          {
            sessionId: card.sessionId,
            reason,
            headline: waitingHeadlineOf({
              reason,
              info,
              question: questions[index]?.find((entry) => entry.id === questionId) ?? null,
              lend: waitingLendsOf({ lends: lends[index] })[0] ?? null,
            }),
            title: sessionTitle({ session }),
            since: waitsSince,
          },
        ];
      }),
    });
  }, [cards, infos, lends, questions, sessions]);
  const ready = useMemo(
    () =>
      waitingOf({
        items: sessions.flatMap((session) => {
          const info = infos[session.id];
          return info === undefined ? [] : readyItemOf({ session, info });
        }),
      }),
    [infos, sessions],
  );
  const returns = useMemo(() => providerReturnsOf({ outages }), [outages]);
  const ahead = useMemo(
    () =>
      aheadOf({
        meetings:
          calendar.loaded.status === 'ready'
            ? nextMeetingsOf({ events: calendar.loaded.events, roles, now, limit: MEETING_LIMIT })
            : [],
        reminders: reminders.filter((entry) => entry.workspaceId === workspaceId),
        returns: isOut ? NO_RETURNS : returns,
        now,
      }),
    [calendar.loaded, isOut, now, reminders, returns, roles, workspaceId],
  );
  const trace = useMemo(
    () =>
      traceOf({
        entries: traceRead.status === 'ready' ? traceRead.value : [],
        waitingIds: new Set(waiting.map((item) => item.sessionId)),
        meetings: transcripts.status === 'ready' ? transcripts.value.rows : [],
        sinceMs: since.atMs,
      }),
    [since.atMs, traceRead, transcripts, waiting],
  );
  const [first] = returns;
  const sentence = homeSentenceOf({
    waitingCount: waiting.length,
    readyCount: ready.length,
    workingCount: running.length,
    isOut,
    outUntil:
      first === undefined
        ? null
        : formatLimitReset({ iso: new Date(first.atMs).toISOString(), nowMs: now }),
    isKnown: !hasFactsFailed,
    hasSessions: sessions.length > 0,
  });
  return {
    now,
    isLoading,
    hasSessions: sessions.length > 0,
    sentence,
    waiting,
    ready,
    running,
    ahead,
    calendar,
    trace,
    traceRead,
    since,
    outages,
    isOut,
  };
};
