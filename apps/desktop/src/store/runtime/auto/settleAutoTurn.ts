import {
  autoRefusalUserReason,
  autoRefusedBlockText,
  isRefusalPayload,
  isResultsPayload,
  refusalStreakOf,
  storedUserOriginOf,
} from '@goodboy/core/auto';
import {
  getAutoTree,
  listAutoDelegations,
  listAutoOutbox,
  listOpenAutoDelegations,
  reconcileAutoReservationStatement,
  type AutoOutboxRow,
  type AutoPhase,
  type AutoTree,
} from '@goodboy/db';
import { holdForAsks } from './asks/holdForAsks';
import { retireAsks } from './asks/retireAsks';
import { applyAutoBlock } from './applyAutoBlock';
import { canSettleEnding } from './close/canSettleEnding';
import { isStepRunning } from './returns/isStepRunning';
import { rowsOfSettledStep } from './returns/rowsOfSettledStep';
import { returnIdsOfRow } from './returns/returnIdsOfRow';
import { readIsLeadClosing } from './level/readIsLeadClosing';
import { repeatReturnStatements } from './returns/repeatReturnStatements';
import { requeueStatements } from './requeueStatements';
import { undecidedReturnsOf } from './returns/undecidedReturnsOf';
import type { AutoTurnEnded } from './ports';
import { readNextToStart } from './slots/readNextToStart';
import type { AgentVerbContext } from './verbContext';

export type SettleAutoTurnParams = Readonly<{
  ctx: AgentVerbContext;
  ended: AutoTurnEnded;
}>;

export type SettleAutoTurnOutcome =
  | Readonly<{ kind: 'settled'; phase: AutoPhase }>
  | Readonly<{ kind: 'dropped'; reason: 'no_tree' | 'not_owner' | 'stale' | 'stopping' }>;

const MAX_CAS_ATTEMPTS = 3;

type ReconcileParams = {
  readonly ctx: AgentVerbContext;
  readonly ended: AutoTurnEnded;
};

const reconcileTurnCost = async ({ ctx, ended }: ReconcileParams): Promise<void> => {
  await ctx.db.transaction({
    statements: [
      reconcileAutoReservationStatement({
        treeId: ended.treeId,
        ownerKind: 'auto_turn',
        ownerId: ended.deliveryId,
        costUsd: ended.costUsd,
        ...(ended.atLeastUsd !== undefined && { atLeastUsd: ended.atLeastUsd }),
        nowMs: ctx.now(),
        abortCode: 'turn_reservation',
      }),
    ],
  });
};

type NextPhaseParams = {
  readonly pendingCount: number;
  readonly wakingCount: number;
  readonly openCount: number;
  readonly hasDelegations: boolean;
};

const nextPhaseOf = ({
  pendingCount,
  wakingCount,
  openCount,
  hasDelegations,
}: NextPhaseParams): AutoPhase => {
  if (wakingCount > 0 || (pendingCount > 0 && openCount === 0)) {
    return 'merging';
  }
  if (openCount > 0) {
    return 'waiting';
  }
  return hasDelegations ? 'done' : 'answering';
};

type ClosedParams = {
  readonly phase: AutoPhase;
  readonly isClosing: boolean;
};

const closedPhaseOf = ({ phase, isClosing }: ClosedParams): AutoPhase =>
  isClosing && (phase === 'done' || phase === 'answering') ? 'finished' : phase;

type AttemptParams = {
  readonly ctx: AgentVerbContext;
  readonly ended: AutoTurnEnded;
  readonly isRefused: boolean;
  readonly isStartRefused: boolean;
  readonly isClosing: boolean;
};

type OwnRefusalParams = {
  readonly row: AutoOutboxRow;
  readonly runId: string;
};

const isRefusalOfRun = ({ row, runId }: OwnRefusalParams): boolean =>
  row.kind === 'refusal' && isRefusalPayload(row.payload) && row.payload.runId === runId;

type RepeatRowParams = {
  readonly row: AutoOutboxRow;
};

const isRepeatRow = ({ row }: RepeatRowParams): boolean =>
  isResultsPayload(row.payload) && row.payload.isRepeat === true;

type RepeatParams = {
  readonly row: AutoOutboxRow;
  readonly delivered: ReadonlyArray<AutoOutboxRow>;
};

const isRepeatedRefusal = ({ row, delivered }: RepeatParams): boolean => {
  if (!isRefusalPayload(row.payload)) {
    return false;
  }
  const { action, code } = row.payload;
  return delivered.some(
    (other) =>
      isRefusalPayload(other.payload) &&
      other.payload.action === action &&
      other.payload.code === code,
  );
};

type DeliveredParams = {
  readonly ctx: AgentVerbContext;
  readonly treeId: AutoTree['id'];
  readonly generation: number;
};

const deliveredRefusalsOf = async ({
  ctx,
  treeId,
  generation,
}: DeliveredParams): Promise<ReadonlyArray<AutoOutboxRow>> => {
  const rows = (
    await listAutoOutbox({ db: ctx.db, treeId, states: ['pending', 'claimed', 'accepted'] })
  ).filter((row) => row.generation === generation);
  const latestOwnerAt = rows
    .filter(
      (row) => row.kind === 'user' && storedUserOriginOf({ value: row.payload }) === 'operator',
    )
    .reduce((latest, row) => Math.max(latest, row.createdAt), 0);
  return rows.filter(
    (row) => row.kind === 'refusal' && row.state === 'accepted' && row.createdAt >= latestOwnerAt,
  );
};

const settleOnce = async ({
  ctx,
  ended,
  isRefused,
  isStartRefused,
  isClosing,
}: AttemptParams): Promise<SettleAutoTurnOutcome | 'retry'> => {
  const tree = await getAutoTree({ db: ctx.db, treeId: ended.treeId });
  if (tree === null) {
    return { kind: 'dropped', reason: 'no_tree' };
  }
  const isCurrent =
    tree.generation === ended.generation &&
    tree.activeRunId === ended.runId &&
    (tree.phase === 'deciding' || tree.phase === 'delegating');
  if (!isCurrent) {
    return { kind: 'dropped', reason: 'stale' };
  }
  if (tree.stopState !== 'none') {
    return { kind: 'dropped', reason: 'stopping' };
  }
  const isYield = tree.isYieldRequested;
  const accepted = (
    await listAutoOutbox({ db: ctx.db, treeId: tree.id, states: ['accepted'] })
  ).filter((row) => row.acceptedRunId === ended.runId);
  const hasFailed = ended.exit === 'error' && !isYield;
  const all = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const undecided = hasFailed ? [] : undecidedReturnsOf({ rows: accepted, delegations: all });
  if (hasFailed) {
    await ctx.db.transaction({ statements: requeueStatements({ ctx, tree, rows: accepted }) });
  }
  const unrepeated = undecided.filter(({ row }) => !isRepeatRow({ row }));
  if (unrepeated.length > 0) {
    await ctx.db.transaction({
      statements: repeatReturnStatements({ ctx, tree, returns: unrepeated }),
    });
  }
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId: tree.id });
  const { free, held } = await holdForAsks({
    ctx,
    tree,
    pending: await listAutoOutbox({ db: ctx.db, treeId: tree.id, states: ['pending'] }),
  });
  const openCount = open.length + held.length;
  const pending = rowsOfSettledStep({
    pending: free,
    isRunning:
      held.length > 0 ||
      isStepRunning({
        open,
        next: await readNextToStart({ db: ctx.db, treeId: tree.id, open }),
      }),
  });
  const deliveredRefusals =
    openCount > 0
      ? await deliveredRefusalsOf({ ctx, treeId: tree.id, generation: tree.generation })
      : [];
  const streak =
    isRefused && openCount === 0 && !pending.some((row) => row.kind === 'user')
      ? refusalStreakOf({
          rows: await listAutoOutbox({ db: ctx.db, treeId: tree.id }),
          generation: tree.generation,
        })
      : null;
  const breakerReason =
    streak?.isBroken === true
      ? autoRefusedBlockText({
          reason: [
            ...new Set(
              streak.refusals.map((payload) => autoRefusalUserReason({ code: payload.code })),
            ),
          ].join('; '),
        })
      : null;
  const phase = isYield
    ? ('delegating' as const)
    : breakerReason !== null
      ? ('blocked' as const)
      : closedPhaseOf({
          phase: nextPhaseOf({
            pendingCount: pending.length,
            wakingCount: pending.filter(
              (row) =>
                row.kind !== 'refusal' ||
                (isStartRefused &&
                  isRefusalOfRun({ row, runId: ended.runId }) &&
                  !isRepeatedRefusal({ row, delivered: deliveredRefusals })),
            ).length,
            openCount,
            hasDelegations: all.length > 0,
          }),
          isClosing,
        });
  const isPermissionWake =
    accepted.length > 0 &&
    accepted.every((row) => {
      const ids = returnIdsOfRow({ row });
      return (
        ids.length > 0 &&
        ids.every(
          (id) =>
            all.find((delegation) => delegation.id === id)?.request['isPermissionRetry'] === true,
        )
      );
    });
  const hasProgress =
    !isPermissionWake &&
    undecided.length === 0 &&
    (isYield || (ended.exit === 'ok' && !isRefused && ended.assistantText.trim() !== ''));
  const applied = await ctx.scheduler.transition({
    treeId: tree.id,
    expect: { phaseRev: tree.phaseRev, generation: tree.generation, from: [tree.phase] },
    to: phase,
    patch: {
      activeRunId: null,
      activeDeliveryId: null,
      noProgressStreak: hasProgress ? 0 : tree.noProgressStreak + 1,
      ...(breakerReason === null ? {} : { blockedReason: breakerReason }),
    },
  });
  if (applied.kind === 'applied') {
    await retireAsks({ ctx, tree: { ...tree, phase } });
    return { kind: 'settled', phase };
  }
  return applied.reason === 'stale' ? 'retry' : { kind: 'dropped', reason: 'stale' };
};

export const settleAutoTurn = async ({
  ctx,
  ended,
}: SettleAutoTurnParams): Promise<SettleAutoTurnOutcome> => {
  if (!(await canSettleEnding({ ctx, treeId: ended.treeId }))) {
    return { kind: 'dropped', reason: 'not_owner' };
  }
  await reconcileTurnCost({ ctx, ended });
  const applied = await applyAutoBlock({ ctx, ended });
  const isRefused = applied.kind === 'refused';
  const isStartRefused =
    applied.kind === 'refused' && (applied.action === 'delegate' || applied.action === 'propose');
  const isClosing =
    applied.kind === 'applied' &&
    applied.action === 'finish' &&
    (await readIsLeadClosing({ db: ctx.db, treeId: ended.treeId }));
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
    const outcome = await settleOnce({ ctx, ended, isRefused, isStartRefused, isClosing });
    if (outcome !== 'retry') {
      return outcome;
    }
  }
  return { kind: 'dropped', reason: 'stale' };
};
