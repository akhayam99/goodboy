import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type {
  Session,
  SessionId,
  SessionStage,
  SessionStageInfo,
  SessionViewPrefs,
  WorkspaceId,
} from '@goodboy/types';
import { ATTENTION_REASON_META, attentionWordsOf } from '../../../features/session/session-stage';
import { useAppStore } from '../../store';
import type { SessionGithubState } from '../../types';
import { useProjectFilteredSessions } from '../sessionFilters/selectors';
import { usePinnedSessionIds } from '../session-pins/selectors';
import { withExemptSessions } from './filterSessionList';
import { sortAndGroupSessions, type AttentionSinceBySession } from './sortAndGroupSessions';
import { DEFAULT_PREFS, type GroupedSessions } from './types';
import { attentionCountOf, type AttentionCount } from './attentionCountOf';
import { cachedStageInfoOf } from './cachedStageInfoOf';
import { stageInfosOf } from './stageInfosOf';
import { sessionOrderOf, type SessionOrder } from './sessionOrderOf';
import { openSessionsOf, type OpenSessionLists } from './openSessionsOf';
import { lastTurnBySessionOf } from './lastTurnBySessionOf';

export const useSessionViewPrefs = (workspaceId: WorkspaceId | null): SessionViewPrefs => {
  const prefs = useAppStore((s) =>
    workspaceId ? (s.sessionViewPrefs[workspaceId] ?? null) : null,
  );
  const getSessionViewPrefs = useAppStore((s) => s.getSessionViewPrefs);

  useEffect(() => {
    if (workspaceId && prefs === null) {
      getSessionViewPrefs(workspaceId);
    }
  }, [workspaceId, prefs, getSessionViewPrefs]);

  return prefs ?? DEFAULT_PREFS;
};

export const useSessionStageInfo = (session: Session): SessionStageInfo =>
  useAppStore(useShallow((s) => cachedStageInfoOf({ state: s, session })));

export const useSessionStageInfos = (
  sessions: ReadonlyArray<Session>,
): Readonly<Record<string, SessionStageInfo>> =>
  useAppStore((s) => stageInfosOf({ state: s, sessions }));

const stagesEqual = (
  next: Readonly<Record<SessionId, SessionStage>>,
  prev: Readonly<Record<SessionId, SessionStage>>,
): boolean => {
  const keys = Object.keys(next) as SessionId[];
  return keys.length === Object.keys(prev).length && keys.every((id) => next[id] === prev[id]);
};

const useStableStages = (
  stages: Readonly<Record<SessionId, SessionStage>>,
): Readonly<Record<SessionId, SessionStage>> => {
  const ref = useRef(stages);
  if (!stagesEqual(stages, ref.current)) {
    ref.current = stages;
  }
  return ref.current;
};

const NO_EXEMPT_IDS: ReadonlySet<string> = new Set();

type SinceParams = {
  readonly infos: Readonly<Record<SessionId, SessionStageInfo>>;
};

const attentionSinceOfInfos = ({ infos }: SinceParams): AttentionSinceBySession =>
  Object.fromEntries(Object.entries(infos).map(([id, info]) => [id, info.attentionSince]));

type StageSourcesParams = {
  readonly workspaceId: WorkspaceId | null;
  readonly sessions: ReadonlyArray<Session>;
  readonly exemptIds?: ReadonlySet<string>;
  readonly isFilterIgnored?: boolean;
};

const useStageSources = ({
  workspaceId,
  sessions,
  exemptIds = NO_EXEMPT_IDS,
  isFilterIgnored = false,
}: StageSourcesParams) => {
  const projectMatched = useProjectFilteredSessions({ workspaceId, sessions });
  const filteredSessions = useMemo(
    () =>
      isFilterIgnored
        ? sessions
        : withExemptSessions({ sessions, matched: projectMatched, exemptIds }),
    [isFilterIgnored, sessions, projectMatched, exemptIds],
  );
  const infos = useAppStore((s) => stageInfosOf({ state: s, sessions: filteredSessions }));
  const stageMap = useMemo(() => {
    const picked: Record<SessionId, SessionStage> = {};
    for (const session of filteredSessions) {
      const info = infos[session.id];
      if (info !== undefined) {
        picked[session.id] = info.stage;
      }
    }
    return picked;
  }, [filteredSessions, infos]);
  return { filteredSessions, stages: useStableStages(stageMap), infos };
};

type SessionsParams = {
  readonly sessions: ReadonlyArray<Session>;
};

const useGithubBySession = ({
  sessions,
}: SessionsParams): Readonly<Record<SessionId, SessionGithubState>> =>
  useAppStore(
    useShallow((s) =>
      Object.fromEntries(
        sessions.flatMap((session) => {
          const github = s.sessionGithub[session.id];
          return github === undefined ? [] : [[session.id, github] as const];
        }),
      ),
    ),
  );

const useLastTurnBySession = (sessions: ReadonlyArray<Session>): Readonly<Record<string, string>> =>
  useAppStore(useShallow((s) => lastTurnBySessionOf({ state: s, sessions })));

function groupedSessionsEqual(
  next: ReadonlyArray<GroupedSessions>,
  prev: ReadonlyArray<GroupedSessions>,
): boolean {
  if (next.length !== prev.length) {
    return false;
  }
  for (let i = 0; i < next.length; i++) {
    const nextGroup = next[i];
    const prevGroup = prev[i];
    if (nextGroup === undefined || prevGroup === undefined) {
      return false;
    }
    if (nextGroup.key !== prevGroup.key) {
      return false;
    }
    if (nextGroup.sessions.length !== prevGroup.sessions.length) {
      return false;
    }
    for (let j = 0; j < nextGroup.sessions.length; j++) {
      if (nextGroup.sessions[j] !== prevGroup.sessions[j]) {
        return false;
      }
    }
  }
  return true;
}

type GroupedOptions = {
  readonly isFilterIgnored?: boolean;
};

export const useStageGroupedSessions = (
  workspaceId: WorkspaceId | null,
  sessions: ReadonlyArray<Session>,
  { isFilterIgnored = false }: GroupedOptions = {},
): ReadonlyArray<GroupedSessions> => {
  const prefs = useSessionViewPrefs(workspaceId);
  const { filteredSessions, stages, infos } = useStageSources({
    workspaceId,
    sessions,
    isFilterIgnored,
  });
  const sessionGithub = useGithubBySession({ sessions: filteredSessions });
  const lastTurnBySession = useLastTurnBySession(filteredSessions);
  const attentionSinceBySession = useMemo(() => attentionSinceOfInfos({ infos }), [infos]);
  const previousRef = useRef<ReadonlyArray<GroupedSessions> | null>(null);
  const grouped = useMemo(
    () =>
      sortAndGroupSessions({
        sessions: filteredSessions,
        prefs: { ...prefs, group: 'stage' },
        githubState: sessionGithub,
        stageBySession: stages,
        lastTurnBySession,
        attentionSinceBySession,
      }),
    [filteredSessions, prefs, sessionGithub, stages, lastTurnBySession, attentionSinceBySession],
  );
  if (previousRef.current !== null && groupedSessionsEqual(grouped, previousRef.current)) {
    return previousRef.current;
  }
  previousRef.current = grouped;
  return grouped;
};

export type WorkspaceAttention = AttentionCount & {
  readonly reasons: ReadonlyArray<string>;
  readonly quietReasons: ReadonlyArray<string>;
  readonly countedSessions: ReadonlyArray<Session>;
};

type WordsParams = {
  readonly items: ReadonlyArray<{ readonly id: string; readonly info: SessionStageInfo }>;
  readonly isCounted: boolean;
  readonly counted: ReadonlySet<string>;
};

const reasonWordsOf = ({ items, isCounted, counted }: WordsParams): ReadonlyArray<string> => {
  const words = items.flatMap(({ id, info }) =>
    info.stage === 'attention' && info.attention !== null && counted.has(id) === isCounted
      ? [
          info.attention === 'unread-reply'
            ? ATTENTION_REASON_META['unread-reply'].words
            : attentionWordsOf({ reason: info.attention, counts: info }),
        ]
      : [],
  );
  return [...new Set(words.filter((word) => word.trim() !== ''))];
};

type AttentionParams = {
  readonly workspaceId: WorkspaceId | null;
  readonly sessions: ReadonlyArray<Session>;
};

export const useWorkspaceAttention = ({
  workspaceId,
  sessions,
}: AttentionParams): WorkspaceAttention => {
  const { filteredSessions, stages, infos } = useStageSources({
    workspaceId,
    sessions,
    isFilterIgnored: true,
  });
  const unplaced = useAppStore((state) => state.unplacedSessions);
  return useMemo(() => {
    const items = filteredSessions.flatMap((session) => {
      const info = unplaced.has(session.id) ? undefined : infos[session.id];
      return info === undefined ? [] : [{ id: session.id, info }];
    });
    const attention = attentionCountOf({ items });
    const counted = new Set(attention.countedIds);
    const [waiting] = sortAndGroupSessions({
      sessions: filteredSessions.filter((session) => counted.has(session.id)),
      prefs: DEFAULT_PREFS,
      githubState: {},
      stageBySession: stages,
      attentionSinceBySession: attentionSinceOfInfos({ infos }),
    });
    return {
      ...attention,
      reasons: reasonWordsOf({ items, isCounted: true, counted }),
      quietReasons: reasonWordsOf({ items, isCounted: false, counted }),
      countedSessions: waiting?.sessions ?? [],
    };
  }, [filteredSessions, stages, infos, unplaced]);
};

export const useSessionOrder = ({ workspaceId, sessions }: AttentionParams): SessionOrder => {
  const pinnedIds = usePinnedSessionIds({ workspaceId });
  const { filteredSessions, infos } = useStageSources({
    workspaceId,
    sessions,
    isFilterIgnored: true,
  });
  const lastTurnBySession = useLastTurnBySession(filteredSessions);
  return useMemo(
    () => sessionOrderOf({ sessions: filteredSessions, pinnedIds, infos, lastTurnBySession }),
    [filteredSessions, pinnedIds, infos, lastTurnBySession],
  );
};

type OpenSessionsParams = AttentionParams & {
  readonly pinnedIds: ReadonlyArray<SessionId>;
  readonly shownId: SessionId | null;
};

export const useOpenSessions = ({
  workspaceId,
  sessions,
  pinnedIds,
  shownId,
}: OpenSessionsParams): OpenSessionLists => {
  const { stages } = useStageSources({ workspaceId, sessions, isFilterIgnored: true });
  const lastTurnBySession = useLastTurnBySession(sessions);
  return useMemo(
    () => openSessionsOf({ sessions, pinnedIds, lastTurnBySession, stages, shownId }),
    [sessions, pinnedIds, lastTurnBySession, stages, shownId],
  );
};
