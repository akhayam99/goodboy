import { describe, expect, it } from 'vitest';
import { brandId, type AutoReservationId, type AutoTreeId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  AUTO_SEED_NOW,
  AUTO_SEED_ROOT,
  AUTO_SEED_SESSION,
  seedAutoSession,
  seedAutoTree,
} from '../test-helpers/auto-seeds';
import {
  getAutoReservation,
  insertAutoReservationStatement,
  listAutoReservations,
  readAutoTreeSpend,
  readAutoTurnUsd,
  reconcileAutoReservationStatement,
  reconcileStoppedAutoReservationsStatement,
  releaseAutoReservationStatement,
  type AutoReservationOwnerKind,
} from './auto-reservations';

const treeId = brandId<AutoTreeId>({ value: 'tree-1' });

const world = async () => {
  const db = await makeMigratedTestDatabase();
  await seedAutoSession({ db });
  await seedAutoTree({ db, capUsd: 5 });
  return db;
};

type ReserveParams = {
  readonly db: Awaited<ReturnType<typeof world>>;
  readonly owner: string;
  readonly usd: number;
  readonly ownerKind?: AutoReservationOwnerKind;
};

const reserve = async ({ db, owner, usd, ownerKind = 'attempt' }: ReserveParams) => {
  const statement = insertAutoReservationStatement({
    id: brandId<AutoReservationId>({ value: `reservation-${owner}` }),
    treeId,
    ownerKind,
    ownerId: owner,
    reservedUsd: usd,
    nowMs: AUTO_SEED_NOW,
  });
  await db.execute(statement.sql, statement.params);
};

describe('auto reservations and spend', () => {
  it('reads settled, held and remaining from the one query, holding nothing for a child', async () => {
    const db = await world();
    await reserve({ db, owner: 'attempt-a', usd: 1.5 });
    await reserve({ db, owner: 'turn-1', usd: 0.5, ownerKind: 'auto_turn' });
    expect(await readAutoTreeSpend({ db, treeId })).toEqual({
      capUsd: 5,
      settledUsd: 0,
      liveUsd: 0,
      reservedUsd: 0.5,
      remainingUsd: 4.5,
      estimatedUsd: 0,
    });
    expect(
      await readAutoTreeSpend({ db, treeId: brandId<AutoTreeId>({ value: 'missing' }) }),
    ).toBeNull();
  });

  it('settles a child at its cost, at nothing when unknown, and Auto at its hold', async () => {
    const db = await world();
    await reserve({ db, owner: 'attempt-a', usd: 1.5 });
    await reserve({ db, owner: 'attempt-b', usd: 3 });
    await reserve({ db, owner: 'turn-1', usd: 0.5, ownerKind: 'auto_turn' });
    const turn = reconcileAutoReservationStatement({
      treeId,
      ownerKind: 'auto_turn',
      ownerId: 'turn-1',
      costUsd: null,
      nowMs: AUTO_SEED_NOW,
      abortCode: 'reconcile',
    });
    const known = reconcileAutoReservationStatement({
      treeId,
      ownerKind: 'attempt',
      ownerId: 'attempt-a',
      costUsd: 0.25,
      nowMs: AUTO_SEED_NOW,
      abortCode: 'reconcile',
    });
    const unknown = reconcileAutoReservationStatement({
      treeId,
      ownerKind: 'attempt',
      ownerId: 'attempt-b',
      costUsd: null,
      nowMs: AUTO_SEED_NOW,
      abortCode: 'reconcile',
    });
    const outcome = await db.transaction({ statements: [known, unknown, turn] });
    expect(outcome.status).toBe('committed');
    expect(await readAutoTreeSpend({ db, treeId })).toEqual({
      capUsd: 5,
      settledUsd: 0.75,
      liveUsd: 0,
      reservedUsd: 0,
      remainingUsd: 4.25,
      estimatedUsd: 0.5,
    });
    const b = await getAutoReservation({
      db,
      treeId,
      ownerKind: 'attempt',
      ownerId: 'attempt-b',
    });
    expect(b).toMatchObject({ state: 'reconciled', actualUsd: 0, isCostKnown: false });
  });

  it('reconciles once: the second try aborts and changes nothing', async () => {
    const db = await world();
    await reserve({ db, owner: 'attempt-a', usd: 1 });
    const statement = reconcileAutoReservationStatement({
      treeId,
      ownerKind: 'attempt',
      ownerId: 'attempt-a',
      costUsd: 0.4,
      nowMs: AUTO_SEED_NOW,
      abortCode: 'reconcile',
    });
    expect((await db.transaction({ statements: [statement] })).status).toBe('committed');
    const second = await db.transaction({ statements: [statement] });
    expect(second).toEqual({ status: 'aborted', abortCode: 'reconcile', index: 0 });
    expect((await readAutoTreeSpend({ db, treeId }))?.settledUsd).toBe(0.4);
  });

  it('frees a released reservation from the remaining budget', async () => {
    const db = await world();
    await reserve({ db, owner: 'turn-1', usd: 0.5, ownerKind: 'auto_turn' });
    expect((await readAutoTreeSpend({ db, treeId }))?.remainingUsd).toBe(4.5);
    const release = releaseAutoReservationStatement({
      treeId,
      ownerKind: 'auto_turn',
      ownerId: 'turn-1',
      reason: 'stale_result',
      nowMs: AUTO_SEED_NOW,
    });
    await db.execute(release.sql, release.params);
    expect((await readAutoTreeSpend({ db, treeId }))?.remainingUsd).toBe(5);
    const rows = await listAutoReservations({ db, treeId });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ state: 'released', releasedReason: 'stale_result' });
  });
});

type SettleTurnParams = {
  readonly db: Awaited<ReturnType<typeof world>>;
  readonly costUsd: number | null;
  readonly atLeastUsd?: number | null;
};

const settleTurn = async ({ db, costUsd, atLeastUsd }: SettleTurnParams) => {
  const outcome = await db.transaction({
    statements: [
      reconcileAutoReservationStatement({
        treeId,
        ownerKind: 'auto_turn',
        ownerId: 'turn-1',
        costUsd,
        ...(atLeastUsd !== undefined && { atLeastUsd }),
        nowMs: AUTO_SEED_NOW,
        abortCode: 'reconcile',
      }),
    ],
  });
  const row = await getAutoReservation({
    db,
    treeId,
    ownerKind: 'auto_turn',
    ownerId: 'turn-1',
  });
  return { status: outcome.status, actualUsd: row?.actualUsd, isCostKnown: row?.isCostKnown };
};

const turnHeld = async () => {
  const db = await world();
  await reserve({ db, owner: 'turn-1', usd: 0.5, ownerKind: 'auto_turn' });
  return db;
};

describe('a turn of the Lead whose last run has no cost', () => {
  it.each([
    { name: 'nothing', atLeastUsd: null, actualUsd: 0.5 },
    { name: 'less than the hold', atLeastUsd: 0.2, actualUsd: 0.5 },
    { name: 'as much as the hold', atLeastUsd: 0.5, actualUsd: 0.5 },
    { name: 'more than the hold', atLeastUsd: 1.4, actualUsd: 1.4 },
  ])('costs $actualUsd, as an estimate, when $name is known', async ({ atLeastUsd, actualUsd }) => {
    const db = await turnHeld();

    expect(await settleTurn({ db, costUsd: null, atLeastUsd })).toEqual({
      status: 'committed',
      actualUsd,
      isCostKnown: false,
    });
    expect(await readAutoTreeSpend({ db, treeId })).toMatchObject({
      settledUsd: actualUsd,
      estimatedUsd: actualUsd,
      reservedUsd: 0,
    });
  });

  it('takes the late cost in place of the estimate, once', async () => {
    const db = await turnHeld();
    await settleTurn({ db, costUsd: null, atLeastUsd: 1.4 });

    const late = { status: 'committed', actualUsd: 1.9, isCostKnown: true };
    expect(await settleTurn({ db, costUsd: 1.9 })).toEqual(late);
    expect(await settleTurn({ db, costUsd: 1.9 })).toEqual({ ...late, status: 'aborted' });
    expect((await readAutoTreeSpend({ db, treeId }))?.settledUsd).toBe(1.9);
  });

  it('never falls below what was known when the late cost is of one run only', async () => {
    const db = await turnHeld();
    await settleTurn({ db, costUsd: null, atLeastUsd: 1.7 });

    expect(await settleTurn({ db, costUsd: 1.4 })).toMatchObject({ actualUsd: 1.7 });
  });

  it('takes a late cost below the hold, which was only a guess', async () => {
    const db = await turnHeld();
    await settleTurn({ db, costUsd: null });

    expect(await settleTurn({ db, costUsd: 0.1 })).toMatchObject({
      actualUsd: 0.1,
      isCostKnown: true,
    });
  });

  it('counts once when the same end is told again, and rises when more is known', async () => {
    const db = await turnHeld();
    await settleTurn({ db, costUsd: null, atLeastUsd: 1.4 });

    expect(await settleTurn({ db, costUsd: null, atLeastUsd: 1.4 })).toEqual({
      status: 'aborted',
      actualUsd: 1.4,
      isCostKnown: false,
    });
    expect(await settleTurn({ db, costUsd: null, atLeastUsd: 1.7 })).toEqual({
      status: 'committed',
      actualUsd: 1.7,
      isCostKnown: false,
    });
    expect((await readAutoTreeSpend({ db, treeId }))?.settledUsd).toBe(1.7);
  });

  it('leaves a known cost alone', async () => {
    const db = await turnHeld();
    await settleTurn({ db, costUsd: 0.3 });

    expect(await settleTurn({ db, costUsd: null, atLeastUsd: 1.4 })).toEqual({
      status: 'aborted',
      actualUsd: 0.3,
      isCostKnown: true,
    });
  });
});

type LeadRunParams = {
  readonly db: Awaited<ReturnType<typeof world>>;
  readonly id: string;
  readonly at: number;
  readonly usd: number;
  readonly hasEnded?: boolean;
};

const leadRun = async ({ db, id, at, usd, hasEnded = false }: LeadRunParams) => {
  await db.execute(
    `INSERT INTO provider_runs
       (id, session_id, provider, model, status_kind, status_payload, created_at)
     VALUES (?, ?, 'anthropic', 'sonnet', 'streaming', '{}', ?)`,
    [id, AUTO_SEED_SESSION, at],
  );
  await db.execute(
    `INSERT INTO telemetry_records
       (id, run_id, session_id, kind, provider, model, input_tokens, output_tokens,
        estimated_cost_usd, recorded_at)
     VALUES (?, ?, ?, 'turn', 'anthropic', 'sonnet', 1, 1, ?, ?)`,
    [`telemetry-${id}`, id, AUTO_SEED_SESSION, usd, at],
  );
  await db.execute('UPDATE agents SET provider_run_id = ? WHERE id = ?', [id, AUTO_SEED_ROOT]);
  if (hasEnded) {
    await db.execute(
      `INSERT INTO agent_turn_spans
         (run_id, agent_id, workspace_id, step_role, provider, model, started_at, ended_at,
          end_reason)
       VALUES (?, ?, 'workspace-harborline', 'lead', 'anthropic', 'sonnet', ?, ?, 'failed')`,
      [id, AUTO_SEED_ROOT, at, at + 1],
    );
  }
};

describe('a turn of the Lead that nobody saw end', () => {
  it('counts every run of the turn, and none of the turn before', async () => {
    const db = await turnHeld();
    await leadRun({ db, id: 'run-before', at: AUTO_SEED_NOW - 1_000, usd: 9, hasEnded: true });
    await leadRun({ db, id: 'run-first', at: AUTO_SEED_NOW + 10, usd: 0.4, hasEnded: true });
    await leadRun({ db, id: 'run-second', at: AUTO_SEED_NOW + 20, usd: 0.3, hasEnded: true });
    await leadRun({ db, id: 'run-third', at: AUTO_SEED_NOW + 30, usd: 0.7 });
    await db.execute("UPDATE auto_trees SET active_run_id = 'run-first'");

    expect(await readAutoTurnUsd({ db, treeId, deliveryId: 'turn-1' })).toBeCloseTo(1.4, 9);
    const statement = reconcileStoppedAutoReservationsStatement({ treeId, nowMs: AUTO_SEED_NOW });
    await db.execute(statement.sql, statement.params);

    const spend = await readAutoTreeSpend({ db, treeId });
    expect(spend?.settledUsd).toBeCloseTo(1.4, 9);
    expect(spend?.estimatedUsd).toBeCloseTo(1.4, 9);
  });

  it('does not take the run of the turn before when the new one has not started', async () => {
    const db = await turnHeld();
    await leadRun({ db, id: 'run-before', at: AUTO_SEED_NOW - 1_000, usd: 9 });

    expect(await readAutoTurnUsd({ db, treeId, deliveryId: 'turn-1' })).toBeNull();
    const statement = reconcileStoppedAutoReservationsStatement({ treeId, nowMs: AUTO_SEED_NOW });
    await db.execute(statement.sql, statement.params);

    expect((await readAutoTreeSpend({ db, treeId }))?.settledUsd).toBe(0.5);
  });
});
