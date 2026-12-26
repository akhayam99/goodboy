import {
  deleteSetting,
  listResolveAttempts,
  listResolveCandidateItems,
  listResolveCandidates,
  listResolveQueueItems,
  listResolveThreads,
  listDiffCommentsForSession,
  undoResolveLanding,
} from '@goodboy/db';
import type { ResolveCandidate, ResolveThread } from '@goodboy/types';
import { noteIdOfThread } from '../../../../features/resolve/notes/noteThread';
import {
  undoCandidate,
  type UndoCandidateOutcome,
} from '../../../../features/worktree/undoCandidate';
import { tauriDatabase } from '../../../../shared/lib/db';
import { busyFolderLineOf } from '../../folder-writes/busyFolderLineOf';
import { refreshFolder } from '../../folder-writes/refreshFolder';
import { loadResolveCandidatesInto } from '../loadResolveCandidatesInto';
import { loadResolveQueueItemsInto } from '../loadResolveQueueItemsInto';
import { projectResolveRows } from '../projectResolveRows';
import type { SessionParams, SliceParams, ThreadParams } from '../types';
import { clearLandingRecord, readLandingRecord, type LandingRecord } from './landingRecord';
import { workingTreeLandingKeyOf } from './workingTreeLanding';

type Params = SliceParams & ThreadParams;

type Landed = {
  readonly candidate: ResolveCandidate;
  readonly record: LandingRecord | null;
  readonly itemIds: ReadonlyArray<string>;
};

type RefusedKind = Exclude<UndoCandidateOutcome['kind'], 'undone'>;

const NOT_APPLIED = 'This fix is not applied any more. Nothing was changed.';
const FILES_ONLY =
  'The lines are back, but the comment changed in the meantime. Reopen it to work on it again.';

const REFUSED: Readonly<Record<RefusedKind, string>> = {
  changedSince: 'You changed these lines after the fix, so Undo would lose them.',
  committedSince: "The fix is part of a later commit now, so Undo can't take it out.",
  buried: "There are newer commits after the fix, so Undo can't take it out.",
  online: "The fix is already online, so Undo can't take it back.",
  otherBranch: 'The folder is on another branch now. Go back to the branch of the fix first.',
  notKept: 'The lines from before the fix are no longer kept, so Undo has nothing to put back.',
};

const landedOf = async ({ sessionId }: SessionParams): Promise<ReadonlyArray<Landed>> => {
  const db = tauriDatabase;
  const candidates = (await listResolveCandidates({ db, sessionId })).filter(
    (candidate) => candidate.state === 'integrated',
  );
  return Promise.all(
    candidates.map(async (candidate) => ({
      candidate,
      record: await readLandingRecord({ candidateId: candidate.id }),
      itemIds: (await listResolveCandidateItems({ db, candidateId: candidate.id })).map(
        (item) => item.queueItemId,
      ),
    })),
  );
};

type NoteParams = {
  readonly thread: ResolveThread;
};

const noteIdOf = ({ thread }: NoteParams): string | null =>
  thread.originKind === 'diff_comment'
    ? (thread.diffCommentId ?? noteIdOfThread({ threadId: thread.threadId }))
    : null;

const reloadSession = async ({ set, get, sessionId }: SliceParams & SessionParams) => {
  const db = tauriDatabase;
  const notes = await listDiffCommentsForSession(db, sessionId);
  set((state) => ({ diffComments: { ...state.diffComments, [sessionId]: notes } }));
  projectResolveRows({
    set,
    get,
    sessionId,
    rows: await listResolveThreads({ db, sessionId }),
    attempts: await listResolveAttempts({ db, sessionId }),
  });
  await loadResolveQueueItemsInto({ set, sessionId });
  await loadResolveCandidatesInto({ set, sessionId });
};

export const undoAppliedFix = async ({ set, get, sessionId, threadId }: Params): Promise<void> => {
  const db = tauriDatabase;
  const entries = await listResolveQueueItems({ db, sessionId });
  const target = entries.find((entry) => entry.thread.threadId === threadId);
  const landed = await landedOf({ sessionId });
  const own = landed.find((entry) => entry.itemIds.includes(target?.item.id ?? ''));
  if (target === undefined || own === undefined) {
    throw new Error(NOT_APPLIED);
  }
  const landedWith = own.record?.landedWith ?? own.candidate.id;
  const { worktreePath } = own.candidate;
  const together = landed.filter(
    ({ candidate, record }) => (record?.landedWith ?? candidate.id) === landedWith,
  );
  const write = await undoCandidate({ worktreePath, candidateId: landedWith });
  if (write.kind === 'busy') {
    throw new Error(
      busyFolderLineOf({ holder: write.holder, sessionPhaseRuns: get().sessionPhaseRuns }),
    );
  }
  if (write.outcome.kind !== 'undone') {
    await loadResolveCandidatesInto({ set, sessionId });
    throw new Error(REFUSED[write.outcome.kind]);
  }
  const now = Date.now();
  const isReopened = await undoResolveLanding({
    db,
    candidates: together.map(({ candidate, record, itemIds }) => ({
      candidateId: candidate.id,
      threads: entries
        .filter((entry) => itemIds.includes(entry.item.id))
        .map(({ item, thread }) => ({
          row: {
            ...thread,
            state: 'fixed',
            stage: 'proposed',
            commitShas: record?.commitShas[thread.threadId] ?? thread.commitShas,
            closedAt: null,
            closedSource: null,
            updatedAt: now,
          },
          expectedRevision: thread.revision,
          itemId: item.id,
          noteId: noteIdOf({ thread }),
        })),
    })),
  });
  for (const { candidate } of together) {
    await clearLandingRecord({ candidateId: candidate.id });
    await deleteSetting(db, workingTreeLandingKeyOf({ candidateId: candidate.id }));
  }
  await reloadSession({ set, get, sessionId });
  await refreshFolder({ get, sessionId, mountId: null, worktreePath });
  if (!isReopened) {
    throw new Error(FILES_ONLY);
  }
};
