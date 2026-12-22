import type { VoiceWatchRecord } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { saveVoiceTurn } from './voice-turns';
import { listVoiceWatches, moveVoiceWatch, saveVoiceWatch } from './voice-watches';

const WORKSPACE = 'workspace-harborline';

const watch: VoiceWatchRecord = {
  id: 'watch-ci',
  turnId: 'turn-merge',
  workspaceId: WORKSPACE,
  condition: {
    kind: 'pullRequest.checksPass',
    ref: { kind: 'pullRequest', id: 'payments-api#318', label: 'payments-api#318' },
    expectedSha: 'a1b2c3d',
  },
  thenStep: {
    commandId: 'pullRequest.merge',
    args: { pullRequest: { repo: 'payments-api', number: 318 } },
  },
  state: 'waiting',
  expiresAt: '2026-12-16T11:06:00.000Z',
  createdAt: '2026-12-15T11:06:00.000Z',
};

const seed = async () => {
  const db = await makeMigratedTestDatabase();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Harborline', 'harborline', 1, 1)`,
    [WORKSPACE],
  );
  await saveVoiceTurn({
    db,
    record: {
      id: 'turn-merge',
      threadId: null,
      workspaceId: WORKSPACE,
      origin: 'user',
      source: 'voice',
      said: 'mergia quando la CI è verde',
      languages: ['it'],
      place: { label: '', refs: [] },
      status: 'done',
      outcome: 'Watching payments-api#318',
      isTainted: false,
      steps: [],
      items: [],
      createdAt: '2026-12-15T11:06:00.000Z',
    },
  });
  return db;
};

describe('voice watches', () => {
  it('saves a watch with its condition and the step it will run', async () => {
    const db = await seed();
    await saveVoiceWatch({ db, record: watch });

    expect(await listVoiceWatches({ db, workspaceId: WORKSPACE })).toEqual([watch]);
  });

  it('writes the same watch once when two windows save it', async () => {
    const db = await seed();
    await Promise.all([
      saveVoiceWatch({ db, record: watch }),
      saveVoiceWatch({ db, record: watch }),
    ]);

    expect(await listVoiceWatches({ db, workspaceId: WORKSPACE })).toHaveLength(1);
  });

  it('lets one window fire a waiting watch and refuses the second', async () => {
    const db = await seed();
    await saveVoiceWatch({ db, record: watch });

    const isFirstMoved = await moveVoiceWatch({ db, id: watch.id, from: 'waiting', to: 'fired' });
    const isSecondMoved = await moveVoiceWatch({ db, id: watch.id, from: 'waiting', to: 'fired' });

    expect([isFirstMoved, isSecondMoved]).toEqual([true, false]);
    expect((await listVoiceWatches({ db, workspaceId: WORKSPACE }))[0]?.state).toBe('fired');
  });

  it('goes with its turn', async () => {
    const db = await seed();
    await saveVoiceWatch({ db, record: watch });
    await db.execute('DELETE FROM voice_turns WHERE id = ?', ['turn-merge']);

    expect(await listVoiceWatches({ db, workspaceId: WORKSPACE })).toEqual([]);
  });

  it('skips a watch whose condition is damaged', async () => {
    const db = await seed();
    await saveVoiceWatch({ db, record: watch });
    await db.execute('UPDATE voice_watches SET condition = ?', ['not json']);

    expect(await listVoiceWatches({ db, workspaceId: WORKSPACE })).toEqual([]);
  });
});
