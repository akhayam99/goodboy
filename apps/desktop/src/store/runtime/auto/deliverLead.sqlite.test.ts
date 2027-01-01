import { describe, expect, it } from 'vitest';
import { getAutoTree, listAutoOutbox } from '@goodboy/db';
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
    expect(text).toContain('GOAL: question one');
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

describe('the text for a provider that did not hold the chat before', () => {
  it('hides a key of an earlier message, and is left out when there is none', async () => {
    const key = ['ghp', 'abcdefghijklmnopqrstuvwxyz012345'].join('_');
    const state = await makeDeliveryWorld();
    await addUserRow({
      world: state.world,
      id: 'outbox-user-1',
      text: `push ledger-core with ${key}`,
      atMs: 1_000,
    });
    await state.world.db.execute(
      `UPDATE auto_outbox SET state = 'accepted', accepted_run_id = 'run-1'`,
    );
    await addUserRow({ world: state.world, id: 'outbox-user-2', text: 'go on', atMs: 2_000 });

    await deliver(state);

    const [turn] = state.ports.autoTurns;
    expect(turn?.text).toContain(key);
    expect(turn?.movedText).toContain('push ledger-core with [redacted]');
    expect(turn?.movedText).toContain('go on');
    expect(turn?.movedText).not.toContain(key);

    const plain = await makeDeliveryWorld();
    await addUserRow({ world: plain.world, id: 'outbox-user-1', text: 'split the export' });
    await deliver(plain);
    expect(plain.ports.autoTurns[0]?.movedText).toBeUndefined();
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
