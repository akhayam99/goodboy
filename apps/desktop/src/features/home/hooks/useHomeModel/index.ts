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
import { dayFactOf } from '../../model/dayFactOf';
import { doneCountsOf } from '../../model/doneCountsOf';
import { providerReturnsOf, type ProviderReturn } from '../../model/providerReturnsOf';
import { restSentenceOf } from '../../model/restSentenceOf';
import { sinceOf } from '../../model/sinceOf';
import { openedDayOf } from '../../model/openedDayOf';
import { homeDays } from '../../homeDays';
import { DUE_CLOCK_MS } from '../../../capture/dueClock';
import { homeNotes } from '../../homeNotes';
import { TRANSCRIPT_LIMIT } from '../../model/transcriptLimit';
import { traceOf } from '../../model/traceOf';
import { waitingHeadlineOf } from '../../model/waitingHeadlineOf';
import { waitingOf, type WaitingItem } from '../../model/waitingOf';
import { waitingSentenceOf } from '../../model/waitingSentenceOf';
import { nextMeetingsOf } from '../../reads/nextMeetingsOf';
import { useHomeRead } from '../useHomeRead';
import { usePickUp } from '../usePickUp';
import { useNextUpEvents } from '../useNextUpEvents';
import { useSentenceRoom } from '../useSentenceRoom';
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
          questionId: null,
        },
      ]
    : [];

export const useHomeModel = ({ workspaceId }: Params) => {
  const now = useNow(CLOCK_MS);
  const dueNow = useNow(DUE_CLOCK_MS);
  const today = dayStartOf({ at: now });
  const sessions = useSessions();
  const unplaced = useAppStore((state) => state.unplacedSessions);
  const placed = useMemo(
    () => sessions.filter((session) => !unplaced.has(session.id)),
    [sessions, unplaced],
  );
  const { running } = useNowSessions({});
  const infos = useAppStore((state) => stageInfosOf({ state, sessions }));
  const { cards } = useNeedsYou({ sessions: placed, infos });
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
  const lastDayMs = useMemo(
    () =>
      isLoading
        ? null
        : homeDays.visit({
            workspaceId,
            now: today,
            openedDayMs: openedDayOf({ sessions: useAppStore.getState().sessions, now: today }),
          }),
    [isLoading, today, workspaceId],
  );
  const since = useMemo(() => sinceOf({ now, lastDayMs }), [lastDayMs, now]);
  const traceRead = useHomeRead({
    load: async () => ({
      sinceMs: since.atMs,
      entries: await readWorkspaceTrace({ workspaceId, sinceMs: since.atMs }),
    }),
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
            questionId: questionId ?? null,
          },
        ];
      }),
    });
  }, [cards, infos, lends, questions, sessions]);
  const ready = useMemo(
    () =>
      waitingOf({
        items: placed.flatMap((session) => {
          const info = infos[session.id];
          return info === undefined ? [] : readyItemOf({ session, info });
        }),
      }),
    [infos, placed],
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
        entries: traceRead.status === 'ready' ? traceRead.value.entries : [],
        waitingIds: new Set(waiting.map((item) => item.sessionId)),
        meetings: transcripts.status === 'ready' ? transcripts.value.rows : [],
        sinceMs: since.atMs,
      }),
    [since.atMs, traceRead, transcripts, waiting],
  );
  const pickUp = usePickUp({
    workspaceId,
    sessions: placed,
    infos,
    waiting,
    trace,
    isTraceReading: traceRead.status === 'loading',
    now,
  });
  const [first] = returns;
  const isDayReading =
    !calendar.isSourcesReady || (calendar.isConnected && calendar.loaded.status === 'loading');
  const isKnown = !hasFactsFailed;
  const hasSessions = sessions.length > 0;
  const facts: Omit<Parameters<typeof restSentenceOf>[0], 'room'> = {
    workingCount: running.length,
    readyCount: ready.length,
    limit: isOut
      ? {
          until:
            first === undefined
              ? null
              : formatLimitReset({ iso: new Date(first.atMs).toISOString(), nowMs: now }),
        }
      : null,
    done:
      traceRead.status === 'loading' ||
      (traceRead.status === 'ready' && traceRead.value.sinceMs !== since.atMs) ||
      transcripts.status === 'loading'
        ? { status: 'reading' }
        : { status: 'known', value: doneCountsOf({ rows: trace }) },
    since: since.words,
    notes: homeNotes.countsOf({ entries: reminders, now: dueNow }),
    day: !hasSessions
      ? { status: 'known', value: null }
      : isDayReading
        ? { status: 'reading' }
        : { status: 'known', value: dayFactOf({ ahead }) },
  };
  const full = restSentenceOf(facts);
  const { sentenceRef, room } = useSentenceRoom({ text: full.map((part) => part.text).join('') });
  return {
    now,
    isLoading: isLoading || (waiting.length === 0 && unplaced.size > 0),
    hasSessions,
    sentence: waitingSentenceOf({ count: waiting.length, isKnown, hasSessions }),
    rest: room === 'full' ? full : restSentenceOf({ ...facts, room }),
    restRef: sentenceRef,
    waiting,
    ready,
    pickUp,
    running,
    ahead,
    calendar,
    trace,
    traceRead,
    outages,
  };
};
