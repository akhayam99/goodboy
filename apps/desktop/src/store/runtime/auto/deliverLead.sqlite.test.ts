import { describe, expect, it } from 'vitest';
import { getAutoTree, listAutoOutbox } from '@goodboy/db';
import { EMPTY_USER_FACTS } from '@goodboy/core/auto';
import { deliverNext } from './deliver';
import { settleAutoTurn } from './settleAutoTurn';
import { WORLD_TREE } from './testing/autoWorld';
import {
  addOutboxRow,
  addUserRow,
  endedTurn,
  makeDeliveryWorld,
  type DeliveryWorld,
} from './testing/deliveryWorld';

const deliver = (state: DeliveryWorld) =>
  deliverNext({ ctx: state.ctx, treeId: WORLD_TREE, onEnded: state.onEnded });

type ResultsRowParams = {
  readonly state: DeliveryWorld;
  readonly id: string;
  readonly batchId: string;
};

const addResultsRow = ({ state, id, batchId }: ResultsRowParams) =>
  addOutboxRow({
    world: state.world,
    id,
    kind: 'results',
    payload: { kind: 'results', batchId, results: [] },
  });

describe('the text a delivery hands to the Lead turn', () => {
  it('is the same when a stored text is sent again', async () => {
    const state = await makeDeliveryWorld();
    await addUserRow({ world: state.world, id: 'outbox-user-1', text: 'hello' });
    state.ports.setAutoTurnOutcome({ kind: 'refused', message: 'offline' });
    await deliver(state);
    await state.world.db.execute(`UPDATE auto_trees SET phase = 'merging', blocked_reason = NULL`);
    state.ports.setAutoTurnOutcome(null);

    await deliver(state);

    const [first, again] = state.ports.autoTurns;
    expect(first?.text).toContain('hello');
    expect(again?.text).toBe(first?.text);
  });

  it('lists a permission for one call nowhere among the answers that still hold', async () => {
    const state = await makeDeliveryWorld();
    const rows = [
      { text: 'Permission for Bash is granted for this one call.', permissionOnceAllows: ['Bash'] },
      {
        text: 'Denied Write. Keep the header.\nPermission for Read is granted for this one call.',
        userText: 'Keep the header.',
        permissionOnceAllows: ['Read'],
      },
      { text: 'The user allowed harborline-csv.' },
    ];
    for (const [index, row] of rows.entries()) {
      await addOutboxRow({
        world: state.world,
        id: `outbox-permission-${index}`,
        kind: 'user',
        payload: { kind: 'user', facts: EMPTY_USER_FACTS, origin: 'permission', ...row },
      });
    }
    await state.world.db.execute(`UPDATE auto_outbox SET state = 'accepted'`);
    await addUserRow({ world: state.world, id: 'outbox-user-now', text: 'go on' });

    await deliver(state);

    const text = state.ports.autoTurns[0]?.text ?? '';
    const given = text.slice(text.indexOf('ANSWERS THE USER GAVE')).split('\n');
    expect(given.slice(1, 3)).toEqual(['- Keep the header.', '- The user allowed harborline-csv.']);
  });

  it('carries the last three exchanges, and not the message of this delivery twice', async () => {
    const state = await makeDeliveryWorld();
    for (const [index, text] of ['one', 'two', 'three', 'four'].entries()) {
      await addUserRow({
        world: state.world,
        id: `outbox-user-${index}`,
        text: `question ${text}`,
        atMs: 1_000 + index,
      });
      await state.world.db.execute(
        `UPDATE auto_outbox SET state = 'accepted', accepted_run_id = ? WHERE id = ?`,
        [`run-${index}`, `outbox-user-${index}`],
      );
    }
    await addUserRow({
      world: state.world,
      id: 'outbox-user-9',
      text: 'question now',
      atMs: 2_000,
    });

    await deliver(state);

    const text = state.ports.autoTurns[0]?.text ?? '';
    expect(text).toContain('EARLIER IN THIS CONVERSATION, OLDEST FIRST');
    expect(text.split('question one')).toHaveLength(2);
    expect(text).toContain('WHAT THE USER ASKED IN THIS RUN, OLDEST FIRST');
    expect(
      text.split('EARLIER IN THIS CONVERSATION, OLDEST FIRST')[1]?.split('RUN LEDGER')[0],
    ).not.toContain('question one');
    expect(text).toContain('FIRST ASK: question one');
    expect(text).toContain('question two');
    expect(text).toContain('question three');
    expect(text).toContain('question four');
    expect(text.split('question now')).toHaveLength(2);
  });
});

describe('the news only text a delivery offers for a resumed Lead turn', () => {
  it('keeps the news and the run ledger and leaves out the state the session already has', async () => {
    const state = await makeDeliveryWorld();
    for (const [index, text] of ['one', 'two'].entries()) {
      await addUserRow({
        world: state.world,
        id: `outbox-user-${index}`,
        text: `question ${text}`,
        atMs: 1_000 + index,
      });
      await state.world.db.execute(
        `UPDATE auto_outbox SET state = 'accepted', accepted_run_id = ? WHERE id = ?`,
        [`run-${index}`, `outbox-user-${index}`],
      );
    }
    await addUserRow({
      world: state.world,
      id: 'outbox-user-9',
      text: 'question now',
      atMs: 2_000,
    });

    await deliver(state);

    const [turn] = state.ports.autoTurns;
    expect(turn?.text).toContain('EARLIER IN THIS CONVERSATION, OLDEST FIRST');
    expect(turn?.text).toContain('STATE OF THIS CONVERSATION');
    expect(turn?.resumeText).toContain('question now');
    expect(turn?.resumeText).toContain('RUN LEDGER');
    expect(turn?.resumeText).not.toContain('EARLIER IN THIS CONVERSATION');
    expect(turn?.resumeText).not.toContain('WHAT THE USER ASKED IN THIS RUN');
    expect(
      turn?.resumeText
        ?.trimEnd()
        .endsWith(turn?.text.slice(turn.text.indexOf('RUN LEDGER')).trimEnd() ?? ''),
    ).toBe(true);
  });
});

describe('results that land while the Lead is answering', () => {
  it('reach the Lead together in its next turn', async () => {
    const state = await makeDeliveryWorld();
    await addUserRow({ world: state.world, id: 'outbox-user-1', text: 'split the export' });
    await deliver(state);
    const running = state.ports.autoTurns[0];
    await addResultsRow({ state, id: 'outbox-results-a', batchId: 'batch-a' });
    await addResultsRow({ state, id: 'outbox-results-b', batchId: 'batch-b' });

    expect(await deliver(state)).toMatchObject({ kind: 'idle', reason: 'no_rows' });
    await settleAutoTurn({
      ctx: state.ctx,
      ended: endedTurn({ runId: running?.runId ?? '', deliveryId: 'outbox-user-1' }),
    });
    expect((await getAutoTree({ db: state.world.db, treeId: WORLD_TREE }))?.phase).toBe('merging');
    await deliver(state);

    expect(state.ports.autoTurns).toHaveLength(2);
    const text = state.ports.autoTurns[1]?.text ?? '';
    expect(text).toContain('Results of batch batch-a:');
    expect(text).toContain('Results of batch batch-b:');
    expect(
      await listAutoOutbox({ db: state.world.db, treeId: WORLD_TREE, states: ['pending'] }),
    ).toEqual([]);
  });
});
