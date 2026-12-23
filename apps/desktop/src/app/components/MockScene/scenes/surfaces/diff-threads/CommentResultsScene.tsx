import { useEffect, useState } from 'react';
import type { ResolveCandidate, ResolveThread } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { ResolveCandidateWithItems } from '../../../../../../store/slices/resolve/state';
import { ShellFrame } from '../../shellChrome';
import { NOTE_IDS, resolveNotesFor, type NotePlace } from '../../resolveNotesSeed';
import { MOUNT_TARGET, msAgo } from '../../resolveSeed';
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
  'fix-ready' | 'answered' | 'applied' | 'failed' | 'question' | 'gone';

type NoteKey = keyof typeof NOTE_IDS;

type Props = {
  readonly variant: CommentResultsVariant;
};

type Shape = {
  readonly keys: ReadonlyArray<NoteKey>;
  readonly patch: Partial<ResolveThread>;
  readonly candidate: ResolveCandidate['state'] | null;
};

const RETIRED_PATH = 'src/webhooks/retryQueue.ts';
const FIX_SHA = 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a';
const BASE_SHA = 'c81f4a20d95e73b6f10c8a4d29e75b3f60c19d84';

const ANSWER =
  'Renamed `amt` to **amountMinor** in the handler and in its test, so the unit reads at the call site.';

const NO_CHANGE =
  'The gateway already caps the retry at 30 seconds in `retryPolicy.ts`, two lines above. Nothing to change here.';

const FIX_PATCH = [
  `diff --git a/${APPLY_WEBHOOK_PATH} b/${APPLY_WEBHOOK_PATH}`,
  'index 8e4b7d0..5d2e8b1 100644',
  `--- a/${APPLY_WEBHOOK_PATH}`,
  `+++ b/${APPLY_WEBHOOK_PATH}`,
  '@@ -12,4 +12,4 @@ export const applyWebhook = async (event: ProcessorEvent) => {',
  '   }',
  '-  const amt = event.amount;',
  '+  const amountMinor = event.amount;',
  '   try {',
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
  },
  answered: {
    keys: ['ready'],
    patch: { state: 'answered', disposition: 'no_change', replyDraft: NO_CHANGE, commitShas: null },
    candidate: null,
  },
  applied: {
    keys: ['done'],
    patch: { disposition: 'fix', replyDraft: ANSWER, commitShas: [FIX_SHA] },
    candidate: 'integrated',
  },
  failed: { keys: ['failed'], patch: {}, candidate: null },
  question: { keys: ['needs'], patch: {}, candidate: null },
  gone: { keys: ['open', 'openSecond'], patch: {}, candidate: null },
};

const HANDLERS: FakeHandlers = {
  ...handlersFor(BRANCH_FILES_PATCH),
  worktree_diff_range: () => FIX_PATCH,
};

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
    ...(state === 'integrated' && { isInWorkingTree: true }),
  };
};

export const CommentResultsScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedContextBase({ lens: 'branch' });
    const shape = SHAPES[variant];
    const wanted = new Set(shape.keys.map((key) => NOTE_IDS[key]));
    const seeded = resolveNotesFor({ sessionId: CTX_SESSION_ID, places: PLACES, isStarted: false });
    const entries = seeded.entries
      .filter((entry) => wanted.has(entry.thread.diffCommentId ?? ''))
      .map((entry) => ({ item: entry.item, thread: { ...entry.thread, ...shape.patch } }));
    const threadIds = new Set(entries.map((entry) => entry.thread.threadId));
    useAppStore.setState({
      diffComments: {
        [CTX_SESSION_ID]: seeded.notes
          .filter((note) => wanted.has(note.id))
          .map((note) => ({ ...note, projectId: CTX_PAYMENTS_ID, branch: BRAND_SESSION.branch })),
      },
      sessionResolveQueueItems: { [CTX_SESSION_ID]: entries },
      sessionResolveAttempts: {
        [CTX_SESSION_ID]: seeded.attempts.filter((attempt) =>
          attempt.threadIds.some((threadId) => threadIds.has(threadId)),
        ),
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
      sessionPhaseRuns: { [CTX_SESSION_ID]: [] },
      diffFocus: {},
      branchTab: { [CTX_SESSION_ID]: 'files' },
      branchThreadId: {},
      loadDiffComments: async () => undefined,
      loadResolveSession: async () => undefined,
      drawer: null,
    });
    setIsReady(true);
  }, [variant]);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame session={CTX_SESSION} main={<DiffStage handlers={HANDLERS} centerNote={false} />} />
  );
};
