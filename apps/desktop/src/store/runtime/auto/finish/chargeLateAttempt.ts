import { reconcileAutoReservationStatement, type AutoAttempt, type Database } from '@goodboy/db';

type Params = {
  readonly db: Database;
  readonly attempt: Pick<AutoAttempt, 'id' | 'treeId'>;
  readonly costUsd: number | null;
  readonly nowMs: number;
};

const ABORT_CHARGED = 'late_already_charged';

export const chargeLateAttempt = async ({ db, attempt, costUsd, nowMs }: Params): Promise<void> => {
  await db.transaction({
    statements: [
      reconcileAutoReservationStatement({
        treeId: attempt.treeId,
        ownerKind: 'attempt',
        ownerId: attempt.id,
        costUsd,
        nowMs,
        abortCode: ABORT_CHARGED,
      }),
    ],
  });
};
