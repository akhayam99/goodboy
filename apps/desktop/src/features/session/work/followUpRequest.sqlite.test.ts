import { describe, expect, it } from 'vitest';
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
  await addUserRow({ world: world.state.world, id, text, isNote: true });
  await world.runtime.drive(world.treeId);
  await world.runtime.settled();
};

const scout = (task: string) => ({
  children: [{ role: 'scout', task, reason: 'read only search' }],
});

describe('a follow-up sent while no agent works', () => {
  it('opens a new request in the run graph, with its own agents', async () => {
    const world = await makeRuntimeWorld();
    await ownerSays({ world, id: 'outbox-user-1', text: 'look at the ledger export' });
    await autoDelegates({ world, spec: scout('find the export callers') });
    await autoTurnEnds({ world });
    const first = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: `Found three callers.\n<<step-done id="${first?.childAgentId ?? ''}">>`,
    });
    await autoTurnEnds({ world });

    await ownerSays({ world, id: 'outbox-user-2', text: FOLLOW_UP });
    await autoDelegates({ world, spec: scout('find the retry config'), requestId: 'request-2' });
    await autoTurnEnds({ world });

    const [view] = await readAutoTreeViews({ db: world.state.world.db, sessionId: SESSION });
    if (view === undefined) {
      throw new Error('the Lead tree was expected');
    }
    const entries = requestEntriesOf({
      view,
      graph: graphOf({
        view,
        agents: view.delegations.map(({ childAgentId }) => agentFixture({ id: childAgentId })),
      }),
      speech: { texts: [], readMs: [], editMs: [], fromMs: null, missing: 'gone' },
      known: [],
      mood: 'over',
    });
    expect(entries.map(({ request }) => request)).toEqual([view.rootAsk, FOLLOW_UP]);
    expect(entries.map(({ rows }) => rows.map(({ row }) => row.role))).toEqual([
      ['scout'],
      ['scout'],
    ]);
    expect(world.errors).toEqual([]);
  });
});
