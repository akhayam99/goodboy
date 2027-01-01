import type {
  AgentId,
  AnswerClaim,
  IsoDateTime,
  OpenQuestion,
  OpenQuestionId,
  OpenQuestionSelectMode,
  OpenQuestionStatus,
  SessionId,
  WorkflowId,
  WorkflowRunId,
} from '@goodboy/types';
import type { Database } from '../client';
import { isStringArray, parseJsonColumn } from '../shared/parseJsonColumn';

type OpenQuestionRow = {
  id: string;
  session_id: string;
  workflow_id: string | null;
  workflow_run_id: string | null;
  created_by_step_ordinal: number | null;
  owned_by_step_ordinal: number | null;
  created_by_agent_id: string | null;
  text: string;
  suggested_answers: string;
  recommended_answer: string | null;
  select_mode: string | null;
  user_answer: string | null;
  turn_ordinal: number | null;
  status: string;
  is_blocking?: number;
  answer_source?: 'user' | 'agent' | null;
  answered_by_agent_id?: string | null;
  created_at: number;
  answered_at: number | null;
  answer_delivered_at: number | null;
  answer_claimed_at: number | null;
  answer_claimed_by: string | null;
  answer_error: string | null;
  dismissed_at: number | null;
  is_left_behind?: number;
};

const toSelectMode = (raw: string | null): OpenQuestionSelectMode | undefined => {
  if (raw === 'one' || raw === 'many') {
    return raw;
  }
  return undefined;
};

const toOpenQuestion = (row: OpenQuestionRow): OpenQuestion => {
  return {
    id: row.id as OpenQuestionId,
    sessionId: row.session_id as SessionId,
    workflowId: row.workflow_id ? (row.workflow_id as WorkflowId) : undefined,
    workflowRunId: row.workflow_run_id ? (row.workflow_run_id as WorkflowRunId) : undefined,
    createdByStepOrdinal: row.created_by_step_ordinal ?? undefined,
    ownedByStepOrdinal: row.owned_by_step_ordinal ?? undefined,
    createdByAgentId: row.created_by_agent_id ? (row.created_by_agent_id as AgentId) : undefined,
    text: row.text,
    suggestedAnswers: parseJsonColumn({
      value: row.suggested_answers,
      isValid: isStringArray,
      fallback: [],
    }),
    recommendedAnswer: row.recommended_answer ?? undefined,
    selectMode: toSelectMode(row.select_mode),
    isBlocking: row.is_blocking === 1,
    userAnswer: row.user_answer,
    answerSource: row.answer_source ?? undefined,
    answeredByAgentId:
      row.answered_by_agent_id != null ? (row.answered_by_agent_id as AgentId) : undefined,
    turnOrdinal: row.turn_ordinal ?? undefined,
    status: row.status as OpenQuestionStatus,
    createdAt: new Date(row.created_at).toISOString() as IsoDateTime,
    answeredAt: row.answered_at
      ? (new Date(row.answered_at).toISOString() as IsoDateTime)
      : undefined,
    answerDeliveredAt: row.answer_delivered_at
      ? (new Date(row.answer_delivered_at).toISOString() as IsoDateTime)
      : undefined,
    ...(row.answer_claimed_at !== null &&
      row.answer_claimed_by !== null && {
        answerClaim: { atMs: row.answer_claimed_at, by: row.answer_claimed_by },
      }),
    ...(row.answer_error !== null && { answerError: row.answer_error }),
    ...(row.is_left_behind === 1 && { isAnswerLeftBehind: true }),
    dismissedAt: row.dismissed_at
      ? (new Date(row.dismissed_at).toISOString() as IsoDateTime)
      : undefined,
  };
};

export type InsertOpenQuestionInput = {
  readonly id: OpenQuestionId;
  readonly sessionId: SessionId;
  readonly workflowId?: WorkflowId;
  readonly workflowRunId?: WorkflowRunId;
  readonly createdByStepOrdinal?: number;
  readonly ownedByStepOrdinal?: number;
  readonly createdByAgentId?: AgentId;
  readonly text: string;
  readonly suggestedAnswers: ReadonlyArray<string>;
  readonly recommendedAnswer?: string;
  readonly selectMode?: OpenQuestionSelectMode;
  readonly isBlocking?: boolean;
  readonly turnOrdinal?: number;
  readonly askedAfterMs?: number | undefined;
};

export type InsertOpenQuestionResult = {
  readonly question: OpenQuestion;
  readonly inserted: boolean;
};

export const insertOpenQuestion = async (
  db: Database,
  input: InsertOpenQuestionInput,
): Promise<InsertOpenQuestionResult> => {
  const now = Math.max(Date.now(), (input.askedAfterMs ?? 0) + 1);
  await db.execute(
    `INSERT OR IGNORE INTO open_questions
       (id, session_id, workflow_id, workflow_run_id, created_by_step_ordinal, owned_by_step_ordinal,
        created_by_agent_id, text, suggested_answers, recommended_answer, select_mode, is_blocking,
        turn_ordinal, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
    [
      input.id,
      input.sessionId,
      input.workflowId ?? null,
      input.workflowRunId ?? null,
      input.createdByStepOrdinal ?? null,
      input.ownedByStepOrdinal ?? null,
      input.createdByAgentId ?? null,
      input.text,
      JSON.stringify(input.suggestedAnswers),
      input.recommendedAnswer ?? null,
      input.selectMode ?? null,
      input.isBlocking === true ? 1 : 0,
      input.turnOrdinal ?? null,
      now,
    ],
  );
  const ownRows = await db.select<OpenQuestionRow>(`SELECT * FROM open_questions WHERE id = ?`, [
    input.id,
  ]);
  if (ownRows[0]) {
    return { question: toOpenQuestion(ownRows[0]), inserted: true };
  }
  const existingRows = await db.select<OpenQuestionRow>(
    `SELECT * FROM open_questions WHERE session_id = ? AND text = ? AND status = 'open' LIMIT 1`,
    [input.sessionId, input.text],
  );
  const existing = existingRows[0];
  if (!existing) {
    throw new Error(`open_question insert failed: ${input.id}`);
  }
  return { question: toOpenQuestion(existing), inserted: false };
};

const STILL_GOES_OUT = `(
         q.id IN (SELECT id FROM undelivered_answers)
         OR (
           q.status = 'answered'
           AND q.answer_delivered_at IS NULL
           AND q.answer_claimed_at IS NULL
           AND q.answer_waited_at >= COALESCE(q.answer_failed_at, 0)
         )
       )`;

const LEFT_BEHIND = `(q.status = 'answered' AND q.user_answer IS NOT NULL
       AND q.answer_delivered_at IS NULL AND ${STILL_GOES_OUT} IS NOT TRUE)`;

export const listOpenQuestionsForSession = async (
  db: Database,
  sessionId: SessionId,
  status?: OpenQuestionStatus,
): Promise<ReadonlyArray<OpenQuestion>> => {
  const rows = status
    ? await db.select<OpenQuestionRow>(
        `SELECT q.*, ${LEFT_BEHIND} AS is_left_behind FROM open_questions q
         WHERE q.session_id = ? AND q.status = ? ORDER BY q.created_at ASC`,
        [sessionId, status],
      )
    : await db.select<OpenQuestionRow>(
        `SELECT * FROM open_questions WHERE session_id = ? ORDER BY created_at ASC`,
        [sessionId],
      );
  return rows.map(toOpenQuestion);
};

type SessionsParams = {
  readonly db: Database;
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export const listOpenQuestionsForSessions = async ({
  db,
  sessionIds,
}: SessionsParams): Promise<ReadonlyArray<OpenQuestion>> => {
  if (sessionIds.length === 0) {
    return [];
  }
  const placeholders = sessionIds.map(() => '?').join(', ');
  const rows = await db.select<OpenQuestionRow>(
    `SELECT * FROM open_questions
     WHERE session_id IN (${placeholders}) AND status = 'open'
     ORDER BY created_at ASC`,
    sessionIds,
  );
  return rows.map(toOpenQuestion);
};

export const listAnsweredQuestionsForSessions = async ({
  db,
  sessionIds,
}: SessionsParams): Promise<ReadonlyArray<OpenQuestion>> => {
  if (sessionIds.length === 0) {
    return [];
  }
  const rows = await db.select<OpenQuestionRow>(
    `SELECT * FROM open_questions
     WHERE session_id IN (${sessionIds.map(() => '?').join(', ')}) AND status = 'answered'
     ORDER BY created_at ASC`,
    sessionIds,
  );
  return rows.map(toOpenQuestion);
};

export const listResolvedQuestionTextsForSession = async (
  db: Database,
  sessionId: SessionId,
): Promise<ReadonlyArray<string>> => {
  const rows = await db.select<{ text: string }>(
    `SELECT text FROM open_questions WHERE session_id = ? AND status != 'open'`,
    [sessionId],
  );
  return rows.map((r) => r.text);
};

type GetOpenQuestionByIdParams = {
  readonly db: Database;
  readonly id: OpenQuestionId;
};

export const getOpenQuestionById = async ({
  db,
  id,
}: GetOpenQuestionByIdParams): Promise<OpenQuestion | null> => {
  const rows = await db.select<OpenQuestionRow>('SELECT * FROM open_questions WHERE id = ?', [id]);
  const row = rows[0];
  return row === undefined ? null : toOpenQuestion(row);
};

export type OpenQuestionAnswerProvenance = Readonly<{
  source: 'user' | 'agent';
  agentId?: AgentId;
  claim?: AnswerClaim;
}>;

export const markOpenQuestionAnswered = async (
  db: Database,
  id: OpenQuestionId,
  userAnswer: string,
  provenance?: OpenQuestionAnswerProvenance,
): Promise<boolean> => {
  const now = Date.now();
  const source = provenance?.source ?? 'user';
  const answeredByAgentId = source === 'agent' ? (provenance?.agentId ?? null) : null;
  const { rowsAffected } = await db.execute(
    `UPDATE open_questions
     SET status = 'answered', user_answer = ?, answered_at = ?, answer_source = ?,
         answered_by_agent_id = ?, answer_waited_at = ?, answer_claimed_at = ?,
         answer_claimed_by = ?, answer_failed_at = NULL, answer_error = NULL
     WHERE id = ? AND status = 'open'`,
    [
      userAnswer,
      now,
      source,
      answeredByAgentId,
      provenance?.claim === undefined ? now : null,
      provenance?.claim?.atMs ?? null,
      provenance?.claim?.by ?? null,
      id,
    ],
  );
  return rowsAffected > 0;
};

export type MarkOpenQuestionAnswersDeliveredParams = {
  readonly db: Database;
  readonly ids: ReadonlyArray<OpenQuestionId>;
};

export const markOpenQuestionAnswersDelivered = async ({
  db,
  ids,
}: MarkOpenQuestionAnswersDeliveredParams): Promise<void> => {
  for (const id of ids) {
    await moveAnswer({ db, id, move: { to: 'delivered' } });
  }
};

export type AnswerMove =
  | { readonly to: 'claimed'; readonly claim: AnswerClaim; readonly over: AnswerClaim | null }
  | { readonly to: 'waiting'; readonly claim: AnswerClaim }
  | { readonly to: 'not-sent'; readonly claim: AnswerClaim; readonly error: string }
  | { readonly to: 'delivered' }
  | { readonly to: 'open' };

type MoveAnswerParams = {
  readonly db: Database;
  readonly id: OpenQuestionId;
  readonly move: AnswerMove;
};

type MoveSql = Readonly<{
  set: string;
  from: string;
  params: ReadonlyArray<string | number>;
  fromParams: ReadonlyArray<string | number>;
}>;

type MoveParams = Pick<MoveAnswerParams, 'move'>;

const NO_MARKS =
  'answer_waited_at = NULL, answer_claimed_at = NULL, answer_claimed_by = NULL, answer_failed_at = NULL, answer_error = NULL';

const IS_CLAIM = 'answer_claimed_at = ? AND answer_claimed_by = ?';

const moveSqlOf = ({ move }: MoveParams): MoveSql => {
  switch (move.to) {
    case 'claimed':
      return {
        set: 'answer_claimed_at = ?, answer_claimed_by = ?, answer_error = NULL',
        params: [move.claim.atMs, move.claim.by],
        from: move.over === null ? 'answer_claimed_at IS NULL' : IS_CLAIM,
        fromParams: move.over === null ? [] : [move.over.atMs, move.over.by],
      };
    case 'waiting':
      return {
        set: 'answer_waited_at = ?, answer_claimed_at = NULL, answer_claimed_by = NULL, answer_error = NULL',
        params: [Date.now()],
        from: IS_CLAIM,
        fromParams: [move.claim.atMs, move.claim.by],
      };
    case 'not-sent':
      return {
        set: 'answer_claimed_at = NULL, answer_claimed_by = NULL, answer_failed_at = ?, answer_error = ?',
        params: [Date.now(), move.error],
        from: IS_CLAIM,
        fromParams: [move.claim.atMs, move.claim.by],
      };
    case 'delivered':
      return {
        set: `${NO_MARKS}, answer_delivered_at = ?`,
        params: [Date.now()],
        from: '1 = 1',
        fromParams: [],
      };
    case 'open':
      return {
        set: `${NO_MARKS}, status = 'open', user_answer = NULL, answered_at = NULL, answer_source = NULL, answered_by_agent_id = NULL`,
        params: [],
        from: 'answer_claimed_at IS NULL',
        fromParams: [],
      };
    default: {
      const exhaustive: never = move;
      return exhaustive;
    }
  }
};

export const moveAnswer = async ({ db, id, move }: MoveAnswerParams): Promise<boolean> => {
  const { set, from, params, fromParams } = moveSqlOf({ move });
  const { rowsAffected } = await db.execute(
    `UPDATE open_questions SET ${set}
     WHERE id = ? AND status = 'answered' AND answer_delivered_at IS NULL AND ${from}`,
    [...params, id, ...fromParams],
  );
  return rowsAffected > 0;
};

type UndeliveredParams = {
  readonly db: Database;
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export const listUndeliveredAnswersForSessions = async ({
  db,
  sessionIds,
}: UndeliveredParams): Promise<ReadonlyArray<OpenQuestion>> => {
  if (sessionIds.length === 0) {
    return [];
  }
  const rows = await db.select<OpenQuestionRow>(
    `SELECT q.* FROM open_questions q
     JOIN unsent_answers u ON u.id = q.id
     WHERE u.session_id IN (${sessionIds.map(() => '?').join(', ')})
     ORDER BY q.answered_at ASC, q.id ASC`,
    sessionIds,
  );
  return rows.map(toOpenQuestion);
};

type UndeliveredOfAgentParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
};

export const listUndeliveredAnswersOfAgent = async ({
  db,
  sessionId,
  agentId,
}: UndeliveredOfAgentParams): Promise<ReadonlyArray<OpenQuestion>> => {
  const rows = await db.select<OpenQuestionRow>(
    `SELECT q.* FROM open_questions q
     WHERE q.session_id = ? AND q.created_by_agent_id IS ?
       AND ${STILL_GOES_OUT}
     ORDER BY q.answered_at ASC, q.id ASC`,
    [sessionId, agentId],
  );
  return rows.map(toOpenQuestion);
};

export const markOpenQuestionDismissed = async (
  db: Database,
  id: OpenQuestionId,
): Promise<boolean> => {
  const { rowsAffected } = await db.execute(
    `UPDATE open_questions SET status = 'dismissed', dismissed_at = ? WHERE id = ? AND status = 'open'`,
    [Date.now(), id],
  );
  return rowsAffected > 0;
};

type SupersedeEarlierBlockingQuestionsParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly workflowRunId: WorkflowRunId | null;
  readonly turnOrdinal: number;
  readonly keepIds: ReadonlyArray<OpenQuestionId>;
};

const SUPERSEDED_ANSWER = '[resolved by agent]';

export const supersedeEarlierBlockingQuestions = async ({
  db,
  sessionId,
  agentId,
  workflowRunId,
  turnOrdinal,
  keepIds,
}: SupersedeEarlierBlockingQuestionsParams): Promise<ReadonlyArray<OpenQuestion>> => {
  const keep = keepIds.length === 0 ? '' : ` AND id NOT IN (${keepIds.map(() => '?').join(', ')})`;
  const rows = await db.select<OpenQuestionRow>(
    `SELECT * FROM open_questions
     WHERE session_id = ? AND created_by_agent_id = ? AND workflow_run_id IS ?
       AND status = 'open' AND is_blocking = 1
       AND (turn_ordinal IS NULL OR turn_ordinal < ?)${keep}
     ORDER BY created_at ASC`,
    [sessionId, agentId, workflowRunId, turnOrdinal, ...keepIds],
  );
  if (rows.length === 0) {
    return [];
  }
  const now = Date.now();
  await db.execute(
    `UPDATE open_questions
     SET status = 'answered', user_answer = ?, answered_at = ?, answer_delivered_at = ?,
         answer_source = 'agent'
     WHERE id IN (${rows.map(() => '?').join(', ')}) AND status = 'open'`,
    [SUPERSEDED_ANSWER, now, now, ...rows.map((row) => row.id)],
  );
  return rows.map(toOpenQuestion);
};

export const restoreOpenQuestion = async (db: Database, id: OpenQuestionId): Promise<void> => {
  await db.execute(
    `UPDATE open_questions SET status = 'open', dismissed_at = NULL WHERE id = ? AND status = 'dismissed'`,
    [id],
  );
};

type ReopenUndeliveredAnswerParams = {
  readonly db: Database;
  readonly id: OpenQuestionId;
};

export const reopenUndeliveredAnswer = ({
  db,
  id,
}: ReopenUndeliveredAnswerParams): Promise<boolean> => moveAnswer({ db, id, move: { to: 'open' } });

function normalizeForMatch(s: string): string {
  return s
    .replace(/^\s*(?:[-*]|\d+\.)\s+/, '')
    .trim()
    .toLowerCase();
}

export const markOpenQuestionsResolvedByText = async (
  db: Database,
  sessionId: SessionId,
  texts: ReadonlyArray<string>,
): Promise<number> => {
  if (texts.length === 0) {
    return 0;
  }
  const targets = texts.map(normalizeForMatch).filter((s) => s.length > 0);
  if (targets.length === 0) {
    return 0;
  }

  const rows = await db.select<OpenQuestionRow>(
    `SELECT * FROM open_questions WHERE session_id = ? AND status = 'open'`,
    [sessionId],
  );
  if (rows.length === 0) {
    return 0;
  }

  const toResolve: string[] = [];
  for (const row of rows) {
    const n = normalizeForMatch(row.text);
    if (n.length === 0) {
      continue;
    }
    const hit = targets.some((t) => n === t || n.includes(t) || t.includes(n));
    if (hit) {
      toResolve.push(row.id);
    }
  }
  if (toResolve.length === 0) {
    return 0;
  }

  const now = Date.now();
  const result = await db.execute(
    `UPDATE open_questions
     SET status = 'answered', user_answer = ?, answered_at = ?, answer_delivered_at = ?
     WHERE id IN (${toResolve.map(() => '?').join(', ')}) AND status = 'open'`,
    ['[resolved by agent]', now, now, ...toResolve],
  );
  return result.rowsAffected;
};
