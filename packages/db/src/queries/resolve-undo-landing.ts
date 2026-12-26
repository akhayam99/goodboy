import type { ResolveThread } from '@goodboy/types';
import type { Database, Statement } from '../client';
import { upsertResolveThreadStatement } from './resolve-thread';

type UndoneThread = {
  readonly row: ResolveThread;
  readonly expectedRevision: number;
  readonly itemId: string;
  readonly noteId: string | null;
};

type UndoneCandidate = {
  readonly candidateId: string;
  readonly threads: ReadonlyArray<UndoneThread>;
};

type Params = {
  readonly db: Database;
  readonly candidates: ReadonlyArray<UndoneCandidate>;
  readonly clearedSettings?: ReadonlyArray<string>;
};

type CandidateParams = UndoneCandidate & {
  readonly now: number;
};

type ThreadParams = UndoneThread & {
  readonly candidateId: string;
  readonly now: number;
};

const noteStatementsOf = ({ noteId }: Pick<UndoneThread, 'noteId'>): ReadonlyArray<Statement> =>
  noteId === null
    ? []
    : [
        {
          sql: `UPDATE diff_comments
             SET status = 'open', resolved_at = NULL, consumed_at = NULL, consumed_by_agent_id = NULL
             WHERE id = ?`,
          params: [noteId],
        },
      ];

const threadStatementsOf = ({
  row,
  expectedRevision,
  itemId,
  noteId,
  candidateId,
  now,
}: ThreadParams): ReadonlyArray<Statement> => [
  {
    ...upsertResolveThreadStatement({ row, expectedRevision }),
    abortWhen: 'noChanges',
    abortCode: 'THREAD_CHANGED',
  },
  {
    sql: `UPDATE resolve_queue_items
       SET candidate_revision = ?, approval_state = 'none', approved_revision = NULL,
         approved_reply_hash = NULL, integrated_sha = NULL, delivered_at = NULL, updated_at = ?
       WHERE id = ? AND session_id = ? AND superseded_at IS NULL AND approval_state = 'accepted'`,
    params: [expectedRevision + 1, now, itemId, row.sessionId],
    abortWhen: 'noChanges',
    abortCode: 'ITEM_CHANGED',
  },
  {
    sql: 'UPDATE resolve_candidate_items SET item_revision = ? WHERE candidate_id = ? AND queue_item_id = ?',
    params: [expectedRevision + 1, candidateId, itemId],
    abortWhen: 'noChanges',
    abortCode: 'ITEM_CHANGED',
  },
  ...noteStatementsOf({ noteId }),
];

const candidateStatementsOf = ({
  candidateId,
  threads,
  now,
}: CandidateParams): ReadonlyArray<Statement> => [
  {
    sql: "UPDATE resolve_candidates SET state = 'ready', integrated_sha = NULL, updated_at = ? WHERE id = ? AND state = 'integrated'",
    params: [now, candidateId],
    abortWhen: 'noChanges',
    abortCode: 'CANDIDATE_CHANGED',
  },
  ...threads.flatMap((thread) => threadStatementsOf({ ...thread, candidateId, now })),
];

export const undoResolveFix = async ({
  db,
  candidates,
  clearedSettings = [],
}: Params): Promise<boolean> => {
  const now = Date.now();
  const outcome = await db.transaction({
    statements: [
      ...candidates.flatMap((candidate) => candidateStatementsOf({ ...candidate, now })),
      ...clearedSettings.map((key) => ({
        sql: 'DELETE FROM settings WHERE key = ?',
        params: [key],
      })),
    ],
  });
  return outcome.status === 'committed';
};
