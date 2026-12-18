import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { migrations } from './index';
import { migrate } from './runner';

type TurnRow = {
  readonly id: string;
  readonly workspace_id: string | null;
  readonly origin: string;
  readonly source: string;
  readonly languages: string;
  readonly status: string;
  readonly outcome: string;
  readonly steps: string;
  readonly items: string;
  readonly is_tainted: number;
  readonly created_at: number;
};

const STEPS = JSON.stringify([
  {
    index: 0,
    commandId: 'session.archive',
    text: 'Archive session Retry webhooks without double credit',
    status: 'done',
    reason: null,
    touched: [{ kind: 'session', id: 'session-webhooks' }],
    inverse: { commandId: 'session.unarchive', args: { sessionId: 'session-webhooks' } },
  },
]);

const seed = async ({ count }: { readonly count: number }): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 264 });
  for (let index = 0; index < count; index += 1) {
    await db.execute(
      `INSERT INTO voice_history (id, said, language, source, outcome, status, steps, created_at, updated_at)
       VALUES (?, ?, ?, 'voice', 'Archived', 'done', ?, ?, ?)`,
      [
        `old-${index}`,
        'archivia la sessione dei webhook',
        index % 2 === 0 ? 'it' : null,
        STEPS,
        1000 + index,
        1000 + index,
      ],
    );
  }
  return db;
};

const upgrade = async ({ db }: { readonly db: Database }): Promise<void> => {
  await migrate(
    db,
    migrations.filter((migration) => migration.version <= 265),
  );
};

describe('m265 voice turns', () => {
  it('copies the old voice history rows with their steps and leaves the old table alone', async () => {
    const db = await seed({ count: 3 });
    await upgrade({ db });

    const rows = await db.select<TurnRow>('SELECT * FROM voice_turns ORDER BY created_at');
    expect(rows.map((row) => row.id)).toEqual(['old-0', 'old-1', 'old-2']);
    expect(rows[0]).toMatchObject({
      workspace_id: null,
      origin: 'user',
      source: 'voice',
      languages: '["it"]',
      status: 'done',
      outcome: 'Archived',
      steps: STEPS,
      items: '[]',
      is_tainted: 0,
      created_at: 1000,
    });
    expect(rows[1]?.languages).toBe('[]');
    const old = await db.select<{ n: number }>('SELECT COUNT(*) AS n FROM voice_history');
    expect(old[0]?.n).toBe(3);
  });

  it('copies at most the newest 200 rows', async () => {
    const db = await seed({ count: 205 });
    await upgrade({ db });

    const rows = await db.select<TurnRow>('SELECT id FROM voice_turns ORDER BY created_at');
    expect(rows).toHaveLength(200);
    expect(rows[0]?.id).toBe('old-5');
  });

  it('migrates an empty history', async () => {
    const db = await seed({ count: 0 });
    await upgrade({ db });

    const rows = await db.select<TurnRow>('SELECT id FROM voice_turns');
    expect(rows).toEqual([]);
  });
});
