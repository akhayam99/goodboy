import { brandId, type DiffComment, type IsoDateTime, type MountId } from '@goodboy/types';
import { deixisOf } from '../../../../../features/commands/resolve/deixisOf';
import { noteThreadId } from '../../../../../features/resolve/notes/noteThread';
import type { CaseWorld, WorldParams } from './caseWorld';
import { reviewCaseOf } from './reviewCaseOf';
import { reviewGitFactsOf } from './reviewGitFactsOf';
import { reviewGithubOf } from './reviewGithubOf';
import { reviewRunAgentOf } from './reviewRunAgentOf';
import { reviewSceneOf } from './reviewSceneOf';
import { reviewThreadOf } from './reviewThreadOf';
import { REVIEW_TOPICS } from './reviewTopics';

type NoteParams = {
  readonly fx: WorldParams['fx'];
  readonly isResolved: boolean;
};

const NOTE_ID = 'note-retry-cap';

const noteOf = ({ fx, isResolved }: NoteParams): DiffComment => ({
  id: NOTE_ID,
  sessionId: fx.s2.id,
  filePath: REVIEW_TOPICS[0].path,
  body: REVIEW_TOPICS[0].body,
  status: isResolved ? 'resolved' : 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-12-15T09:30:00.000Z' }),
  authorKind: 'user',
  projectId: fx.payments.id,
  branch: 'nw/webhook-retry',
});

const spokenThreadOf = ({ evalCase }: Pick<WorldParams, 'evalCase'>): string => {
  const thread = evalCase.plan[0]?.args?.['thread'];
  return typeof thread === 'object' && 'spoken' in thread ? thread.spoken : '';
};

export const reviewCommentWorld = ({ fx, evalCase, commandId }: WorldParams): CaseWorld | null => {
  const scene = reviewSceneOf({ evalCase, commandId });
  if (scene === null) {
    return null;
  }
  const sessionId = fx.s2.id;
  const [first, second, third] = REVIEW_TOPICS;
  const isNote = scene.isNote === true;
  const threadId = isNote ? noteThreadId({ noteId: NOTE_ID }) : `PRRT_thread_${first.id}`;
  const target = reviewThreadOf({
    sessionId,
    kind: scene.kind,
    topic: first,
    threadId,
    noteId: isNote ? NOTE_ID : null,
  });
  const spoken = spokenThreadOf({ evalCase });
  const hasOthers = deixisOf({ spoken }) === 'screen' || /retry/u.test(spoken);
  const others = hasOthers
    ? [second, third].map((topic) =>
        reviewThreadOf({
          sessionId,
          kind: 'new',
          topic,
          threadId: `PRRT_thread_${topic.id}`,
          noteId: null,
        }),
      )
    : [];
  const threads = [target, ...others];
  const comments = threads.flatMap((thread) => (thread.comment === null ? [] : [thread.comment]));
  const run =
    scene.run === undefined ? null : reviewRunAgentOf({ sessionId, phase: scene.run, threadId });
  const github = reviewGithubOf({ comments });
  const snapshot = {
    body: first.body,
    author: first.author,
    fingerprint: 'before',
    seenAt: Date.UTC(2026, 11, 15, 10, 0),
    replyIds: [],
  };
  return reviewCaseOf({
    state: {
      drawer: { kind: 'conversation', sessionId, payload: { threadId } },
      diffComments: isNote
        ? { [sessionId]: [noteOf({ fx, isResolved: scene.kind === 'closed' })] }
        : {},
      sessionGithub: { [sessionId]: github },
      mountGithub:
        scene.run === 'joinable'
          ? {
              [brandId<MountId>({ value: 'mount-s2' })]: {
                ...github,
                mountId: brandId<MountId>({ value: 'mount-s2' }),
                projectId: fx.payments.id,
                revision: 1,
                host: 'github.com',
                branch: 'nw/webhook-retry',
                links: [],
                repository: 'northwind/payments-api',
                prs: github.pr === null ? [] : [github.pr],
              },
            }
          : {},
      sessionResolveQueueItems: { [sessionId]: threads.map((thread) => thread.entry) },
      sessionResolveThreads: { [sessionId]: threads.map((thread) => thread.entry.thread) },
      sessionResolveAttempts: {
        [sessionId]: threads.flatMap((thread) => (thread.attempt === null ? [] : [thread.attempt])),
      },
      sessionThreadGit:
        scene.git === undefined
          ? {}
          : {
              [sessionId]: {
                [threadId]: reviewGitFactsOf({
                  git: scene.git,
                  verdict: scene.verdict ?? null,
                }),
              },
            },
      sessionResolveSourceSnapshots:
        scene.isSourceChanged === true
          ? {
              [sessionId]: {
                [threadId]: {
                  ...snapshot,
                  changed: {
                    body: `${first.body} Please add a test too.`,
                    author: first.author,
                    fingerprint: 'after',
                    seenAt: Date.UTC(2026, 11, 15, 11, 0),
                  },
                },
              },
            }
          : {},
      ...(run === null
        ? {}
        : { sessionPhaseRuns: { ...fx.state.sessionPhaseRuns, [sessionId]: [fx.a2, run] } }),
      ...(run === null || run.status !== 'running'
        ? {}
        : {
            agentTurnState: {
              ...fx.state.agentTurnState,
              [run.id]: {
                kind: 'running',
                runId: brandId({ value: 'run-comment' }),
                startedAt: brandId({ value: '2026-12-15T10:05:00.000Z' }),
              },
            },
          }),
    },
  });
};
