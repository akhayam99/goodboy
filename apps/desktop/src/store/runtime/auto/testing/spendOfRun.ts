import type { Database } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { WORLD_NOW } from './autoWorld';

type Params = {
  readonly db: Database;
  readonly runId: string;
  readonly usd: number;
};

export const spendOfRun = async ({ db, runId, usd }: Params): Promise<void> => {
  await db.execute(
    `INSERT OR IGNORE INTO provider_runs
      (id, session_id, provider, model, status_kind, status_payload, created_at)
     VALUES (?, ?, 'anthropic', 'sonnet', 'succeeded', '{}', ?)`,
    [runId, AUTO_SEED_SESSION, WORLD_NOW],
  );
  await db.execute(
    `INSERT INTO telemetry_records
      (id, run_id, session_id, kind, provider, model, input_tokens, output_tokens,
       estimated_cost_usd, recorded_at)
     VALUES (?, ?, ?, 'turn', 'anthropic', 'sonnet', 1, 1, ?, ?)`,
    [`telemetry-${runId}-${usd}`, runId, AUTO_SEED_SESSION, usd, WORLD_NOW],
  );
};
