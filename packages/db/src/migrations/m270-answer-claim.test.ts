import { describe, expect, it } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { listOpenQuestionsForSession } from '../queries/open-question';
import { migrations } from './index';
import { migrate } from './runner';

describe('m270 answer claim', () => {
  it('keeps the answers saved before it, delivered or not, with no claim on them', async () => {
    const db = await makeMigratedTestDatabase({ throughVersion: 269 });
    await db.execute(
      "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('ws-harborline', 'Harborline', 'harborline', 1, 1)",
    );
    await db.execute(
      "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session', 'ws-harborline', 'Round the export', 'idle', 1, 1)",
    );
    await db.execute(
      `INSERT INTO open_questions (id, session_id, text, status, created_at, user_answer, answered_at, answer_delivered_at)
       VALUES ('delivered', 'session', 'Round it?', 'answered', 1, 'Yes', 5, 9),
              ('saved', 'session', 'From January?', 'answered', 2, 'Yes', 6, NULL)`,
    );

    await migrate(db, migrations);

    const answers = await listOpenQuestionsForSession(
      db,
      brandId<SessionId>({ value: 'session' }),
      'answered',
    );
    expect(
      answers.map(({ id, answerDeliveredAt, answerClaim }) => ({
        id,
        isDelivered: answerDeliveredAt !== undefined,
        answerClaim,
      })),
    ).toEqual([
      { id: 'delivered', isDelivered: true, answerClaim: undefined },
      { id: 'saved', isDelivered: false, answerClaim: undefined },
    ]);
  });

  it('counts a saved answer with no mark for seven days, and one with a mark for good', async () => {
    const day = 86_400_000;
    const now = Date.now();
    const db = await makeMigratedTestDatabase({ throughVersion: 269 });
    await db.execute(
      "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('ws-harborline', 'Harborline', 'harborline', 1, 1)",
    );
    await db.execute(
      "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session', 'ws-harborline', 'Round the export', 'idle', 1, 1)",
    );
    await db.execute(
      `INSERT INTO open_questions (id, session_id, text, status, created_at, user_answer, answered_at)
       VALUES ('six-days', 'session', 'Round it?', 'answered', 1, 'Yes', ?),
              ('eight-days', 'session', 'From January?', 'answered', 2, 'Yes', ?),
              ('failed-long-ago', 'session', 'Per line?', 'answered', 3, 'Yes', ?)`,
      [now - 6 * day, now - 8 * day, now - 90 * day],
    );

    await migrate(db, migrations);
    await db.execute(
      "UPDATE open_questions SET answer_failed_at = ? WHERE id = 'failed-long-ago'",
      [now - 90 * day],
    );

    expect(
      await db.select<{ readonly id: string }>('SELECT id FROM unsent_answers ORDER BY id'),
    ).toEqual([{ id: 'failed-long-ago' }, { id: 'six-days' }]);
  });
});
