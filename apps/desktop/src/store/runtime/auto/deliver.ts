import {
  AUTO_BLOCK_TEXT,
  AUTO_OUTBOX_CLAIM_MS,
  AUTO_TURN_CEILING_USD,
  autoRefusalUserReason,
  autoRefusedBlockText,
  autoRemainingForGates,
  isAutoBudgetBlock,
  isAutoNoteCode,
  isRefusalPayload,
  isResultsPayload,
  isUserPayload,
  joinDeliveryParts,
  storedDeliveryOf,
  turnGate,
  type AutoBlockReason,
} from '@goodboy/core/auto';
import {
  acceptAutoOutboxStatement,
  autoBudgetCoversSql,
  autoTreePhaseStatement,
  claimAutoOutboxStatement,
  getAutoTree,
  reserveAutoReservationStatement,
  listAutoDelegations,
  listAutoOutbox,
  readAutoTreeSpend,
  releaseAutoOutboxClaimsStatement,
  releaseAutoReservationStatement,
  storeAutoOutboxDeliveryStatement,
  type AutoOutboxRow,
  type AutoTree,
  type Statement,
} from '@goodboy/db';
import { brandId, type AutoReservationId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { closeOrphanTree, isSessionGone } from './close/closeOrphanTree';
import { holdForAsks } from './asks/holdForAsks';
import { deliveryPartsOf } from './branchFacts/deliveryPartsOf';
import type { OwnTurns } from './createOwnTurns';
import { chooseDeliveryRows } from './deliveryRows';
import { leaveBudgetBlock } from './blocked/leaveBudgetBlock';
import { refusalGateOf } from './refusals/refusalGateOf';
import type { AutoTurnEnded, TurnStartOutcome } from './ports';
import { userOnceAllowsOf } from '../../slices/permissions/userOnceAllowsOf';
import { userImagesOf } from './userImagesOf';
import { movedTextOf } from './talk/movedTextOf';
import { ownTextOfRows } from './talk/ownTextOfRows';
import { userTextOfRows } from './talk/userTextOfRows';
import type { AgentVerbContext } from './verbContext';

export type DeliverParams = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
  onEnded: (ended: AutoTurnEnded) => void;
  sendNowId?: string;
  ownTurns?: OwnTurns;
}>;

export type DeliverOutcome =
  | Readonly<{ kind: 'delivered'; deliveryId: string; runId: string }>
  | Readonly<{ kind: 'accept_pending'; deliveryId: string; runId: string }>
  | Readonly<{
      kind: 'idle';
      reason: 'not_owner' | 'no_tree' | 'stopped' | 'no_rows' | 'lost_race' | 'blocked';
    }>
  | Readonly<{ kind: 'blocked'; reason: string }>;

const ABORT_PHASE = 'deliver_phase';
const ABORT_BUDGET = 'deliver_budget';
const ABORT_ROW = 'deliver_row';
const ABORT_STORE = 'deliver_store';
const ABORT_ACCEPT = 'deliver_accept';
const ABORT_RESERVE = 'deliver_reserve';

type BlockParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly reason: string;
};

const blockTree = async ({ ctx, tree, reason }: BlockParams): Promise<DeliverOutcome> => {
  const isBlockKept =
    tree.blockedReason === reason || !isAutoBudgetBlock({ reason: tree.blockedReason });
  if (tree.phase === 'blocked' && isBlockKept) {
    return { kind: 'idle', reason: 'blocked' };
  }
  await ctx.scheduler.transition({
    treeId: tree.id,
    expect: { phaseRev: tree.phaseRev, generation: tree.generation, from: [tree.phase] },
    to: 'blocked',
    patch: { blockedReason: reason },
  });
  return { kind: 'blocked', reason };
};

type BlockReasonParams = {
  readonly gate: AutoBlockReason;
  readonly primary: AutoOutboxRow;
};

const blockReasonOf = ({ gate, primary }: BlockReasonParams): string => {
  if (
    gate !== 'limit_no_progress' ||
    !isRefusalPayload(primary.payload) ||
    isAutoNoteCode({ code: primary.payload.code })
  ) {
    return AUTO_BLOCK_TEXT[gate];
  }
  return autoRefusedBlockText({
    reason: autoRefusalUserReason({ code: primary.payload.code }),
  });
};

type ClaimStatementsParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
  readonly runId: string;
  readonly text: string;
  readonly at: number;
};

const claimStatements = ({
  ctx,
  tree,
  rows,
  runId,
  text,
  at,
}: ClaimStatementsParams): ReadonlyArray<Statement> => {
  const primary = rows[0];
  const nowMs = ctx.now();
  const ownerId = ctx.scheduler.ownerId;
  if (primary === undefined) {
    return [];
  }
  return [
    autoTreePhaseStatement({
      treeId: tree.id,
      ownerId,
      nowMs,
      expect: { phaseRev: tree.phaseRev, generation: tree.generation, from: [tree.phase] },
      to: 'deciding',
      patch: {
        activeRunId: runId,
        activeDeliveryId: primary.id,
        isNewTurn: true,
        isYieldRequested: false,
        blockedReason: null,
      },
      abortCode: ABORT_PHASE,
    }),
    ...rows.map((row) =>
      claimAutoOutboxStatement({
        outboxId: row.id,
        generation: tree.generation,
        claimedBy: ownerId,
        nowMs,
        claimMs: AUTO_OUTBOX_CLAIM_MS,
        abortCode: `${ABORT_ROW}:${row.id}`,
      }),
    ),
    storeAutoOutboxDeliveryStatement({
      outboxId: primary.id,
      claimedBy: ownerId,
      delivery: { text, rowIds: rows.map((row) => row.id), turn: tree.turnsUsed + 1, at },
      abortCode: ABORT_STORE,
    }),
    {
      sql: `SELECT 1 FROM auto_trees
        WHERE id = ? AND ${autoBudgetCoversSql({ treeRef: 'auto_trees.id' })}`,
      params: [tree.id, AUTO_TURN_CEILING_USD],
      abortWhen: 'noRows',
      abortCode: ABORT_BUDGET,
    },
    reserveAutoReservationStatement({
      id: brandId<AutoReservationId>({ value: `reservation-turn-${primary.id}` }),
      treeId: tree.id,
      ownerKind: 'auto_turn',
      ownerId: primary.id,
      reservedUsd: AUTO_TURN_CEILING_USD,
      nowMs,
      abortCode: ABORT_RESERVE,
    }),
  ];
};

type RollbackParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
  readonly message: string;
};

const rollbackDelivery = async ({ ctx, tree, rows, message }: RollbackParams): Promise<void> => {
  const primary = rows[0];
  if (primary === undefined) {
    return;
  }
  const nowMs = ctx.now();
  const release = releaseAutoOutboxClaimsStatement({
    outboxIds: rows.map((row) => row.id),
    claimedBy: ctx.scheduler.ownerId,
  });
  const reservation = releaseAutoReservationStatement({
    treeId: tree.id,
    ownerKind: 'auto_turn',
    ownerId: primary.id,
    reason: 'delivery_failed',
    nowMs,
  });
  await ctx.db.transaction({
    statements: [
      release,
      reservation,
      {
        sql: `UPDATE auto_trees
          SET turns_used = MAX(turns_used - 1, 0), phase = 'blocked', blocked_reason = ?,
              active_run_id = NULL, active_delivery_id = NULL, is_yield_requested = 0,
              phase_rev = phase_rev + 1, updated_at = ?
          WHERE id = ? AND active_delivery_id = ? AND phase = 'deciding'`,
        params: [message, nowMs, tree.id, primary.id],
      },
    ],
  });
};

type AcceptParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
  readonly started: Extract<TurnStartOutcome, { kind: 'started' | 'duplicate' }>;
  readonly plannedRunId: string;
};

const acceptDelivery = async ({
  ctx,
  tree,
  rows,
  started,
  plannedRunId,
}: AcceptParams): Promise<boolean> => {
  const primary = rows[0];
  if (primary === undefined) {
    return false;
  }
  const statements: Statement[] = rows.map((row) =>
    acceptAutoOutboxStatement({
      outboxId: row.id,
      claimedBy: ctx.scheduler.ownerId,
      runId: started.runId,
      abortCode: `${ABORT_ACCEPT}:${row.id}`,
    }),
  );
  if (started.runId !== plannedRunId) {
    statements.push({
      sql: `UPDATE auto_trees SET active_run_id = ?, phase_rev = phase_rev + 1
        WHERE id = ? AND active_delivery_id = ?`,
      params: [started.runId, tree.id, primary.id],
    });
  }
  const outcome = await ctx.db.transaction({ statements });
  return outcome.status === 'committed';
};

type IdleParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly pending: ReadonlyArray<AutoOutboxRow>;
};

const hasNoRunningChild = async ({ ctx, tree, pending }: IdleParams): Promise<boolean> => {
  if (
    tree.phase !== 'waiting' ||
    !pending.some((row) => row.kind === 'user' || row.kind === 'refusal')
  ) {
    return false;
  }
  const delegations = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  return !delegations.some(
    (delegation) => delegation.state === 'starting' || delegation.state === 'running',
  );
};

type AnswerRowParams = {
  readonly row: AutoOutboxRow;
};

const isAnswerRow = ({ row }: AnswerRowParams): boolean =>
  isUserPayload(row.payload) && row.payload.origin === 'permission';

type AtOnceParams = Omit<IdleParams, 'ctx'>;

const isMessageAtOnce = ({ tree, pending }: AtOnceParams): boolean =>
  tree.phase === 'waiting' && pending.some((row) => row.kind === 'user');

export const deliverNext = async ({
  ctx,
  treeId,
  onEnded,
  sendNowId,
  ownTurns,
}: DeliverParams): Promise<DeliverOutcome> => {
  const isOwner = await ctx.scheduler.claim({ treeId });
  if (!isOwner) {
    return { kind: 'idle', reason: 'not_owner' };
  }
  const tree = await getAutoTree({ db: ctx.db, treeId });
  if (tree === null) {
    return { kind: 'idle', reason: 'no_tree' };
  }
  if (tree.stopState !== 'none' || tree.phase === 'stopping' || tree.phase === 'stopped') {
    return { kind: 'idle', reason: 'stopped' };
  }
  if (await isSessionGone({ ctx, tree })) {
    await closeOrphanTree({ ctx, tree });
    return { kind: 'idle', reason: 'stopped' };
  }
  const { free: pending, held } = await holdForAsks({
    ctx,
    tree,
    pending: await listAutoOutbox({ db: ctx.db, treeId, states: ['pending'] }),
  });
  const isIdle = held.length === 0 && (await hasNoRunningChild({ ctx, tree, pending }));
  const isAtOnce = isMessageAtOnce({ tree, pending });
  const rows = chooseDeliveryRows({
    phase: tree.phase,
    generation: tree.generation,
    pending,
    isIdle,
    isAtOnce,
    sendNowId: sendNowId ?? null,
  });
  const primary = rows[0];
  if (primary === undefined) {
    await leaveBudgetBlock({ ctx, tree });
    return { kind: 'idle', reason: 'no_rows' };
  }
  if (
    isIdle &&
    sendNowId === undefined &&
    primary.kind === 'user' &&
    !isAnswerRow({ row: primary })
  ) {
    console.warn(`[auto] tree ${treeId} waited with no running agent, delivering a user message`);
  }
  const refusalBlock = await refusalGateOf({ ctx, tree, rows });
  if (refusalBlock !== null) {
    return blockTree({ ctx, tree, reason: refusalBlock });
  }
  const spend = await readAutoTreeSpend({ db: ctx.db, treeId });
  const gate = turnGate({
    noProgressStreak: tree.noProgressStreak,
    remainingUsd: autoRemainingForGates({ spend }),
  });
  if (gate !== null) {
    return blockTree({ ctx, tree, reason: blockReasonOf({ gate, primary }) });
  }
  if (rows.some((row) => isResultsPayload(row.payload) && row.payload.isOverWindow === true)) {
    return blockTree({ ctx, tree, reason: AUTO_BLOCK_TEXT.limit_returns });
  }
  if (tree.phase === 'blocked' && !isAutoBudgetBlock({ reason: tree.blockedReason })) {
    return { kind: 'idle', reason: 'blocked' };
  }
  const stored = storedDeliveryOf({ value: primary.payload });
  const isStoredKept = stored !== null && stored.rowIds.length === rows.length;
  const at = isStoredKept ? (stored.at ?? ctx.now()) : ctx.now();
  const parts = isStoredKept ? null : await deliveryPartsOf({ ctx, tree, rows, nowMs: at });
  const text = parts === null ? (stored?.text ?? '') : joinDeliveryParts({ parts });
  const resumeText = parts === null ? undefined : joinDeliveryParts({ parts, isResumed: true });
  const movedText = movedTextOf({ text, parts });
  const runId = ctx.ports.newId();
  const claims = claimStatements({ ctx, tree, rows, runId, text, at });
  const claimed = await ctx.db.transaction({ statements: claims });
  if (claimed.status === 'aborted') {
    if (claimed.abortCode === ABORT_BUDGET) {
      return blockTree({ ctx, tree, reason: AUTO_BLOCK_TEXT.budget });
    }
    return { kind: 'idle', reason: 'lost_race' };
  }
  ownTurns?.begin({ runId });
  const outcome = await ctx.ports
    .startAutoTurn({
      treeId,
      agentId: tree.rootAgentId,
      sessionId: tree.sessionId,
      generation: tree.generation,
      runId,
      deliveryId: primary.id,
      rowIds: rows.map((row) => String(row.id)),
      text,
      ...(resumeText !== undefined && { resumeText }),
      ...(movedText !== text && { movedText }),
      titleText: userTextOfRows({ rows }),
      ownText: ownTextOfRows({ rows }),
      images: userImagesOf({ rows }),
      permissionOnceAllows: userOnceAllowsOf({ rows }),
      onEnded,
    })
    .catch((error: unknown): TurnStartOutcome => ({
      kind: 'refused',
      message: formatError(error),
    }));
  if (outcome.kind === 'refused') {
    ownTurns?.end({ runId });
    await rollbackDelivery({ ctx, tree, rows, message: outcome.message });
    return { kind: 'blocked', reason: outcome.message };
  }
  if (outcome.runId !== runId) {
    ownTurns?.end({ runId });
  }
  const isAccepted = await acceptDelivery({
    ctx,
    tree,
    rows,
    started: outcome,
    plannedRunId: runId,
  });
  return isAccepted
    ? { kind: 'delivered', deliveryId: primary.id, runId: outcome.runId }
    : { kind: 'accept_pending', deliveryId: primary.id, runId: outcome.runId };
};
