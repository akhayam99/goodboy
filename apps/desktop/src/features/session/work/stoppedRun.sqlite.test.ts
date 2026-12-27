import { describe, expect, it } from 'vitest';
import { getAutoTree } from '@goodboy/db';
import { brandId, type SessionId } from '@goodboy/types';
import { agentFixture } from '../../../__tests__/helpers/actionFixtures';
import { graphOf } from '../../auto/testing/runGraphFixtures';
import { requestEntriesOf } from './requestEntriesOf';
import { readAutoTreeViews } from '../../../store/slices/auto-view/readAutoTreeViews';
import { addUserRow } from '../../../store/runtime/auto/testing/deliveryWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  type RuntimeWorld,
} from '../../../store/runtime/auto/testing/runtimeWorld';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });

const FOLLOW_UP = 'now check the notify-relay retries too';

type SayParams = {
  readonly world: RuntimeWorld;
  readonly id: string;
  readonly text: string;
};

const ownerSays = async ({ world, id, text }: SayParams): Promise<void> => {
  world.state.world.clock.advance({ ms: 60_000 });
  const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
  await addUserRow({
    world: world.state.world,
    id,
    text,
    generation: tree?.generation ?? 1,
    isNote: true,
  });
  await world.runtime.drive(world.treeId);
  await world.runtime.settled();
};

const scout = (task: string) => ({
  children: [{ role: 'scout', task, reason: 'read only search' }],
});

describe('a run that was stopped after a second request', () => {
  it('keeps every request on the page, and the one that starts it again', async () => {
    const world = await makeRuntimeWorld();
    await ownerSays({ world, id: 'outbox-user-1', text: 'look at the ledger export' });
    await autoTurnEnds({ world });
    await ownerSays({ world, id: 'outbox-user-2', text: FOLLOW_UP });
    await autoDelegates({ world, spec: scout('find the retry config'), requestId: 'request-2' });
    await autoTurnEnds({ world });
    const textsNow = async () => {
      const [view] = await readAutoTreeViews({ db: world.state.world.db, sessionId: SESSION });
      return [view?.rootAsk, ...(view?.requests ?? []).map(({ text }) => text)];
    };
    const before = await textsNow();
    expect(before).toContain(FOLLOW_UP);

    await world.runtime.stop(world.treeId);
    await world.runtime.settled();

    expect(await textsNow()).toEqual(before);
  });

  it('shows the request that starts the run again after a stop', async () => {
    const world = await makeRuntimeWorld();
    await ownerSays({ world, id: 'outbox-user-1', text: 'look at the ledger export' });
    await autoTurnEnds({ world });
    await world.runtime.stop(world.treeId);
    await world.runtime.settled();
    await ownerSays({ world, id: 'outbox-user-3', text: 'go on, only in ledger-core' });

    const [view] = await readAutoTreeViews({ db: world.state.world.db, sessionId: SESSION });
    expect((view?.requests ?? []).map(({ text }) => text)).toEqual(['go on, only in ledger-core']);
  });

  it('keeps the second answer away from the first request after a stop', async () => {
    const world = await makeRuntimeWorld();
    await ownerSays({ world, id: 'outbox-user-1', text: 'look at the ledger export' });
    await autoTurnEnds({ world });
    await ownerSays({ world, id: 'outbox-user-2', text: FOLLOW_UP });
    await autoTurnEnds({ world });
    const entriesNow = async () => {
      const [view] = await readAutoTreeViews({ db: world.state.world.db, sessionId: SESSION });
      if (view === undefined) {
        throw new Error('the Lead tree was expected');
      }
      const secondAt = asked[0] ?? view.requests?.[0]?.createdAt ?? 0;
      asked.push(secondAt);
      return requestEntriesOf({
        view,
        graph: graphOf({ view, agents: [] }),
        speech: {
          texts: [
            { startMs: secondAt - 1_000, endMs: secondAt - 1_000, text: 'The export is right.' },
            { startMs: secondAt + 1_000, endMs: secondAt + 1_000, text: 'The retries are wrong.' },
          ],
          readMs: [],
          fromMs: 0,
          missing: 'gone',
        },
        known: [],
        mood: 'over',
      }).map(({ request, answer }) => [request, answer?.line]);
    };
    const asked: Array<number> = [];
    const before = await entriesNow();
    expect(before.map(([, line]) => line)).toEqual([
      'The export is right.',
      'The retries are wrong.',
    ]);
    await world.runtime.stop(world.treeId);
    await world.runtime.settled();

    expect(await entriesNow()).toEqual(before);
  });
});
