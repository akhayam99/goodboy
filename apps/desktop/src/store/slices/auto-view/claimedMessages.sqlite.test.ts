import { describe, expect, it } from 'vitest';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { addUserRow } from '../../runtime/auto/testing/deliveryWorld';
import { makeRuntimeWorld } from '../../runtime/auto/testing/runtimeWorld';
import { readAutoTreeViews } from './readAutoTreeViews';

describe('a message a Lead turn has claimed but not yet delivered', () => {
  it('leaves the pending list and stays in the view as claimed until it is accepted', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    const { db } = world.state.world;
    await addUserRow({ world: world.state.world, id: 'outbox-user-1', text: 'split the export' });
    const read = async () => {
      const [view] = await readAutoTreeViews({ db, sessionId: AUTO_SEED_SESSION });
      return view;
    };

    expect((await read())?.claimedMessages).toEqual([]);

    await db.execute("UPDATE auto_outbox SET state = 'claimed'", []);
    const claimed = await read();
    expect(claimed?.pendingMessages).toEqual([]);
    expect(claimed?.claimedMessages?.map((message) => [message.rowId, message.text])).toEqual([
      ['outbox-user-1', 'split the export'],
    ]);

    await db.execute("UPDATE auto_outbox SET state = 'accepted'", []);
    expect((await read())?.claimedMessages).toEqual([]);
  });
});
