import type { Database } from '../client';

type Params = {
  readonly db: Database;
  readonly version: number;
};

type Row = {
  readonly applied_at: number;
};

export const migrationAppliedAt = async ({ db, version }: Params): Promise<number | null> => {
  const [row] = await db.select<Row>('SELECT applied_at FROM schema_version WHERE version = ?', [
    version,
  ]);
  return row?.applied_at ?? null;
};
