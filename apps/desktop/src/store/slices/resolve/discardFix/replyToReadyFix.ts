import {
  getReadyResolveCandidateForItem,
  listResolveAttempts,
  listResolveCandidateItems,
  listResolveQueueItems,
  listResolveThreads,
  restoreResolveFix,
} from '@goodboy/db';
import type { ResolveThread } from '@goodboy/types';
import type { ResolveQueueRow } from '../../../../features/resolve/buildResolveQueueRows';
import { launchRowsOf } from '../../../../features/resolve/reviewRows';
import { tauriDatabase } from '../../../../shared/lib/db';
import { loadResolveCandidatesInto } from '../loadResolveCandidatesInto';
import { loadResolveQueueItemsInto } from '../loadResolveQueueItemsInto';
import { projectResolveRows } from '../projectResolveRows';
import type { SessionParams, SliceParams, ThreadParams } from '../types';
import { DISCARD_FIX_ERROR } from './discardFixError';
import { discardProposedFix } from './discardProposedFix';

type StartParams = {
  readonly threadIds: ReadonlyArray<string>;
  readonly rows: ReadonlyArray<ResolveQueueRow>;
};

type WriteParams = SessionParams & { readonly run: () => Promise<void> };

type Params = SliceParams &
  ThreadParams & {
    readonly serialize: (params: WriteParams) => Promise<void>;
    readonly start: (params: StartParams) => Promise<void>;
  };

type Member = {
  readonly itemId: string;
  readonly thread: ResolveThread;
};

type RestoreParams = SliceParams &
  SessionParams & {
    readonly candidateId: string;
    readonly members: ReadonlyArray<Member>;
  };

const putFixBack = async ({
  set,
  get,
  sessionId,
  candidateId,
  members,
}: RestoreParams): Promise<void> => {
  const db = tauriDatabase;
  const current = await listResolveThreads({ db, sessionId });
  const now = Date.now();
  const threads = members.flatMap(({ itemId, thread }) => {
    const row = current.find((candidate) => candidate.threadId === thread.threadId);
    return row === undefined
      ? []
      : [{ row: { ...thread, updatedAt: now }, expectedRevision: row.revision, itemId }];
  });
  const isRestored =
    threads.length === members.length && (await restoreResolveFix({ db, candidateId, threads }));
  projectResolveRows({
    set,
    get,
    sessionId,
    rows: await listResolveThreads({ db, sessionId }),
    attempts: await listResolveAttempts({ db, sessionId }),
  });
  await loadResolveQueueItemsInto({ set, sessionId });
  await loadResolveCandidatesInto({ set, sessionId });
  if (!isRestored) {
    throw new Error(DISCARD_FIX_ERROR.notRestored);
  }
};

export const replyToReadyFix = async ({
  set,
  get,
  sessionId,
  threadId,
  serialize,
  start,
}: Params): Promise<void> => {
  const db = tauriDatabase;
  const rows = launchRowsOf({ state: get(), sessionId });
  const entries = await listResolveQueueItems({ db, sessionId });
  const target = entries.find((entry) => entry.thread.threadId === threadId);
  if (target === undefined) {
    throw new Error(DISCARD_FIX_ERROR.missing);
  }
  const candidate = await getReadyResolveCandidateForItem({ db, queueItemId: target.item.id });
  if (candidate === null) {
    throw new Error(DISCARD_FIX_ERROR.noReadyFix);
  }
  const memberIds = (await listResolveCandidateItems({ db, candidateId: candidate.id })).map(
    (member) => member.queueItemId,
  );
  const before = await listResolveThreads({ db, sessionId });
  const members = entries.flatMap((entry): ReadonlyArray<Member> => {
    const thread = before.find((row) => row.threadId === entry.thread.threadId);
    return thread === undefined || !memberIds.includes(entry.item.id)
      ? []
      : [{ itemId: entry.item.id, thread }];
  });
  await serialize({
    sessionId,
    run: () => discardProposedFix({ set, get, sessionId, threadId, worktreePath: null }),
  });
  try {
    await start({ threadIds: members.map((member) => member.thread.threadId), rows });
  } catch (error) {
    await serialize({
      sessionId,
      run: () => putFixBack({ set, get, sessionId, candidateId: candidate.id, members }),
    });
    throw error;
  }
};
