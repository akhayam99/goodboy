import { useEffect, useState } from 'react';
import {
  brandId,
  type Agent,
  type IsoDateTime,
  type ProviderRunId,
  type ResolveAttempt,
  type ResolveCandidate,
  type ResolveThread,
  type TurnEvent,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { ResolveCandidateWithItems } from '../../../../../../store/slices/resolve/state';
import { ShellFrame } from '../../shellChrome';
import { NOTE_IDS, resolveNotesFor, type NotePlace } from '../../resolveNotesSeed';
import { isoAgo, MOUNT_TARGET, msAgo } from '../../resolveSeed';
import { BRAND_SESSION } from '../../brand/canon';
import {
  CTX_PAYMENTS_ID,
  CTX_SESSION,
  CTX_SESSION_ID,
  seedContextBase,
} from '../../brand/contextBase';
import {
  APPLY_WEBHOOK_PATH,
  BRANCH_FILES_PATCH,
  POST_CREDIT_PATH,
} from '../../brand/contextDiffPatch';
import { DiffStage, handlersFor } from '../../brand/DiffStage';
import type { FakeHandlers } from '../../brand/fakeTauri';

export type CommentResultsVariant =
  'fix-ready' | 'answered' | 'applied' | 'failed' | 'question' | 'at-work' | 'waits' | 'gone';

type NoteKey = keyof typeof NOTE_IDS;

type Props = {
  readonly variant: CommentResultsVariant;
};

type Shape = {
  readonly keys: ReadonlyArray<NoteKey>;
  readonly patch: Partial<ResolveThread>;
  readonly candidate: ResolveCandidate['state'] | null;
  readonly story: Story | null;
};

type Story = {
  readonly body: string;
  readonly line: number;
};

const RETIRED_PATH = 'src/webhooks/retryQueue.ts';
const FIX_SHA = 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a';
const BASE_SHA = 'c81f4a20d95e73b6f10c8a4d29e75b3f60c19d84';

const STARTED_AT = brandId<IsoDateTime>({ value: isoAgo({ minutes: 1 }) });

const WRITING: ReadonlyArray<TurnEvent> = [
  {
    kind: 'assistant_text',
    runId: brandId<ProviderRunId>({ value: 'mock-fix-run' }),
    delta: 'Writes the event id into the warning',
    at: STARTED_AT,
  },
];

const HOLD_MS = 60_000;

const RETHROW: Story = {
  body: 'Say which event failed before this rethrows. The log has no event id today.',
  line: 29,
};

const GUARD: Story = {
  body: 'Do we need this check? The insert already runs inside the transaction.',
  line: 26,
};

const RETRY: Story = {
  body: 'Wrap this transaction in the shared retry helper, a deadlock should not lose the credit.',
  line: 13,
};

const REPLAY: Story = {
  body: 'A replayed event should not look like a fresh credit to the processor.',
  line: 27,
};

const ANSWER =
  'Added one **warn** line with the event id and the account, right before the rethrow. It carries no payload, so nothing sensitive reaches the log.';

const NO_CHANGE =
  'Yes. The transaction only undoes the credit. The unique key on `processed_events` is what tells a replayed event from a real failure, and this check turns it into a plain 200. Nothing to change here.';

const QUESTION =
  'Should a replayed event keep answering 200 with `credited: false`, or answer 409 so the processor stops retrying?';

const FIX_PATCH = [
  `diff --git a/${APPLY_WEBHOOK_PATH} b/${APPLY_WEBHOOK_PATH}`,
  'index 8e4b7d0..5d2e8b1 100644',
  `--- a/${APPLY_WEBHOOK_PATH}`,
  `+++ b/${APPLY_WEBHOOK_PATH}`,
  '@@ -1,5 +1,6 @@',
  " import type { ProcessorEvent } from '../processor/types';",
  " import { db } from '../db';",
  "+import { log } from '../log';",
  " import { postCredit } from '../ledger/postCredit';",
  " import { isUniqueViolation } from '../db/errors';",
  ' ',
  '@@ -26,6 +27,10 @@ export const applyWebhook = async (event: ProcessorEvent) => {',
  "     if (isUniqueViolation(error, 'processed_events_account_event')) {",
  '       return { status: 200, credited: false };',
  '     }',
  "+    log.warn('webhook credit failed', {",
  '+      eventId: event.id,',
  '+      accountId: event.data.accountId,',
  '+    });',
  '     throw error;',
  '   }',
  ' };',
  '',
].join('\n');

const PLACES: Readonly<Record<NoteKey, NotePlace>> = {
  open: { filePath: RETIRED_PATH, line: 4 },
  openSecond: { filePath: POST_CREDIT_PATH, line: 400 },
  working: { filePath: APPLY_WEBHOOK_PATH, line: 13 },
  needs: { filePath: APPLY_WEBHOOK_PATH, line: 13 },
  ready: { filePath: APPLY_WEBHOOK_PATH, line: 13 },
  failed: { filePath: APPLY_WEBHOOK_PATH, line: 13 },
  done: { filePath: APPLY_WEBHOOK_PATH, line: 13 },
};

const SHAPES: Readonly<Record<CommentResultsVariant, Shape>> = {
  'fix-ready': {
    keys: ['ready'],
    patch: { replyDraft: ANSWER, commitShas: [FIX_SHA] },
    candidate: 'ready',
    story: RETHROW,
  },
  answered: {
    keys: ['ready'],
    patch: { state: 'answered', disposition: 'no_change', replyDraft: NO_CHANGE, commitShas: null },
    candidate: null,
    story: GUARD,
  },
  applied: {
    keys: ['done'],
    patch: { disposition: 'fix', replyDraft: ANSWER, commitShas: [FIX_SHA] },
    candidate: 'integrated',
    story: RETHROW,
  },
  failed: { keys: ['failed'], patch: {}, candidate: null, story: RETRY },
  question: { keys: ['needs'], patch: { question: QUESTION }, candidate: null, story: REPLAY },
  'at-work': { keys: ['working'], patch: {}, candidate: null, story: RETHROW },
  waits: { keys: ['working'], patch: {}, candidate: null, story: RETHROW },
  gone: { keys: ['open', 'openSecond'], patch: {}, candidate: null, story: null },
};

const HANDLERS: FakeHandlers = {
  ...handlersFor(BRANCH_FILES_PATCH),
  worktree_diff_range: () => FIX_PATCH,
  'plugin:event|listen': () => new Promise<never>(() => undefined),
};

type AttemptParams = {
  readonly attempt: ResolveAttempt;
};

const resolverOf = ({ attempt }: AttemptParams): Agent => ({
  id: attempt.agentId,
  sessionId: CTX_SESSION_ID,
  ordinal: 1,
  name: 'Fix: applyWebhook.ts',
  kind: 'resolver',
  status: 'running',
  startedAt: STARTED_AT,
});

type CandidateParams = {
  readonly state: ResolveCandidate['state'];
  readonly itemIds: ReadonlyArray<string>;
};

const candidateOf = ({ state, itemIds }: CandidateParams): ResolveCandidateWithItems => {
  const id = 'mock-diff-result-candidate';
  return {
    candidate: {
      id,
      sessionId: CTX_SESSION_ID,
      revision: 1,
      baseSha: BASE_SHA,
      candidateSha: FIX_SHA,
      worktreePath: MOUNT_TARGET.worktreePath,
      mountTarget: MOUNT_TARGET,
      state,
      integratedSha: state === 'integrated' ? FIX_SHA : null,
      createdAt: msAgo({ minutes: 12 }),
      updatedAt: msAgo({ minutes: 10 }),
    },
    items: itemIds.map((queueItemId) => ({ candidateId: id, queueItemId, itemRevision: 1 })),
    ...(state === 'integrated' && { isInWorkingTree: true, undo: 'files' as const }),
  };
};

const seedComments = ({ variant }: Props): void => {
  const shape = SHAPES[variant];
  const wanted = new Set(shape.keys.map((key) => NOTE_IDS[key]));
  const { story } = shape;
  const places =
    story === null
      ? PLACES
      : {
          ...PLACES,
          ...Object.fromEntries(
            shape.keys.map((key) => [key, { filePath: APPLY_WEBHOOK_PATH, line: story.line }]),
          ),
        };
  const seeded = resolveNotesFor({ sessionId: CTX_SESSION_ID, places, isStarted: false });
  const entries = seeded.entries
    .filter((entry) => wanted.has(entry.thread.diffCommentId ?? ''))
    .map((entry) => ({ item: entry.item, thread: { ...entry.thread, ...shape.patch } }));
  const threadIds = new Set(entries.map((entry) => entry.thread.threadId));
  const attempts = seeded.attempts
    .filter((attempt) => attempt.threadIds.some((threadId) => threadIds.has(threadId)))
    .map((attempt) =>
      variant === 'waits' ? { ...attempt, phase: 'queued' as const, startedAt: null } : attempt,
    );
  useAppStore.setState({
    diffComments: {
      [CTX_SESSION_ID]: seeded.notes
        .filter((note) => wanted.has(note.id))
        .map((note) => ({
          ...note,
          body: story?.body ?? note.body,
          projectId: CTX_PAYMENTS_ID,
          branch: BRAND_SESSION.branch,
        })),
    },
    sessionResolveQueueItems: { [CTX_SESSION_ID]: entries },
    sessionResolveAttempts: {
      [CTX_SESSION_ID]: attempts,
    },
    sessionResolveCandidates: {
      [CTX_SESSION_ID]:
        shape.candidate === null
          ? []
          : [
              candidateOf({
                state: shape.candidate,
                itemIds: entries.map((entry) => entry.item.id),
              }),
            ],
    },
    sessionPhaseRuns: {
      [CTX_SESSION_ID]:
        variant === 'at-work' ? attempts.map((attempt) => resolverOf({ attempt })) : [],
    },
    transcripts: Object.fromEntries(attempts.map((attempt) => [attempt.agentId, WRITING])),
    diffFocus: {},
    branchTab: { [CTX_SESSION_ID]: 'files' },
    branchThreadId: {},
    loadDiffComments: async () => undefined,
    undoAppliedFix: async () => seedComments({ variant: 'fix-ready' }),
    loadResolveSession: async () => undefined,
    drawer: null,
  });
};

export const CommentResultsScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedContextBase({ lens: 'branch' });
    seedComments({ variant });
    setIsReady(true);
  }, [variant]);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame
      session={CTX_SESSION}
      main={<DiffStage handlers={HANDLERS} centerNote={false} holdMs={HOLD_MS} />}
    />
  );
};
