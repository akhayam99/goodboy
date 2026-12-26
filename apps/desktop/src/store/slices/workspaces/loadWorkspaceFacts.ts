import type { Agent, OpenQuestion, SessionId } from '@goodboy/types';
import {
  listAutoTreesToRecover,
  listDecidedNudgeEventsForSessions,
  listOpenQuestionsForSessions,
  listUndeliveredAnswersForSessions,
  type Database,
} from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import { autoRootsOf } from '../../../features/auto/autoRootsOf';
import type { AgentKind } from '../../../features/session/agent-kind';
import { dismissedFingerprintsFromEvents } from '../../../features/suggestions/nextStepOutcomes';
import { readAutoTreeViews } from '../auto-view/readAutoTreeViews';
import type { AutoTreeView } from '../auto-view/state';

export type WorkspaceFacts = Readonly<{
  sessionOpenQuestions: Readonly<Record<SessionId, ReadonlyArray<OpenQuestion>>> | null;
  sessionIds: ReadonlyArray<SessionId>;
  undeliveredAnswers: ReadonlyArray<OpenQuestion> | null;
  sessionDismissedNextSteps: Readonly<Record<SessionId, ReadonlySet<string>>> | null;
  autoTreeViews: Readonly<Record<SessionId, ReadonlyArray<AutoTreeView>>> | null;
  error: string | null;
}>;

type Params = {
  readonly db: Database;
  readonly sessionIds: ReadonlyArray<SessionId>;
  readonly sessionPhaseRuns: Readonly<Record<string, ReadonlyArray<Agent>>>;
  readonly kindOverride: Readonly<Record<string, AgentKind>>;
};

type AutoViewsRead = Readonly<{
  views: Readonly<Record<SessionId, ReadonlyArray<AutoTreeView>>>;
  failure: unknown;
}>;

type ReadAutoViewsParams = {
  readonly db: Database;
  readonly sessionIds: ReadonlyArray<SessionId>;
};

const readMovingAutoViews = async ({
  db,
  sessionIds,
}: ReadAutoViewsParams): Promise<AutoViewsRead> => {
  if (sessionIds.length === 0) {
    return { views: {}, failure: null };
  }
  const wanted = new Set<string>(sessionIds);
  const moving = new Set(
    (await listAutoTreesToRecover({ db }))
      .map((tree) => tree.sessionId)
      .filter((sessionId) => wanted.has(sessionId)),
  );
  const settled = await Promise.allSettled(
    [...moving].map(async (sessionId): Promise<readonly [string, ReadonlyArray<AutoTreeView>]> => [
      sessionId,
      await readAutoTreeViews({ db, sessionId }),
    ]),
  );
  const failed = settled.find((result) => result.status === 'rejected');
  const resting = sessionIds
    .filter((sessionId) => !moving.has(sessionId))
    .map((sessionId): readonly [string, ReadonlyArray<AutoTreeView>] => [sessionId, []]);
  return {
    views: Object.fromEntries([
      ...resting,
      ...settled.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : [])),
    ]),
    failure: failed === undefined ? null : failed.reason,
  };
};

export const loadWorkspaceFacts = async ({
  db,
  sessionIds,
  sessionPhaseRuns,
  kindOverride,
}: Params): Promise<WorkspaceFacts> => {
  const autoSessionIds = sessionIds.filter(
    (sessionId) =>
      autoRootsOf({ agents: sessionPhaseRuns[sessionId] ?? [], kindOverride }).length > 0,
  );
  const [questions, nudges, autoViews, undelivered] = await Promise.allSettled([
    listOpenQuestionsForSessions({ db, sessionIds }),
    listDecidedNudgeEventsForSessions({ db, sessionIds }),
    readMovingAutoViews({ db, sessionIds: autoSessionIds }),
    listUndeliveredAnswersForSessions({ db, sessionIds }),
  ]);
  const failures = [
    questions.status === 'rejected' ? questions.reason : null,
    nudges.status === 'rejected' ? nudges.reason : null,
    autoViews.status === 'rejected' ? autoViews.reason : autoViews.value.failure,
    undelivered.status === 'rejected' ? undelivered.reason : null,
  ].filter((failure) => failure != null);
  return {
    sessionIds,
    sessionOpenQuestions:
      questions.status === 'rejected'
        ? null
        : Object.fromEntries(
            sessionIds.map((sessionId) => [
              sessionId,
              questions.value.filter((question) => question.sessionId === sessionId),
            ]),
          ),
    undeliveredAnswers: undelivered.status === 'rejected' ? null : undelivered.value,
    sessionDismissedNextSteps:
      nudges.status === 'rejected'
        ? null
        : Object.fromEntries(
            sessionIds.map((sessionId) => [
              sessionId,
              dismissedFingerprintsFromEvents({
                events: nudges.value.filter((event) => event.sessionId === sessionId),
              }),
            ]),
          ),
    autoTreeViews: autoViews.status === 'rejected' ? null : autoViews.value.views,
    error: failures.length === 0 ? null : formatError(failures[0]),
  };
};
