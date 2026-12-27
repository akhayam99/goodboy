import { describe, expect, it } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import { requestBoundariesOf } from '../../../../auto/graph/requestBoundariesOf';
import { requestIndexOf } from '../../../../auto/graph/requestIndexOf';
import { runRequestCountOf } from './runRequestCountOf';
import { youMarkerOf } from './youMarkerOf';
import { withAssistantPart } from '../../../../../shared/utils/assistantPart/withAssistantPart';
import { readAutoTreeViews } from '../../../../../store/slices/auto-view/readAutoTreeViews';
import { addUserRow } from '../../../../../store/runtime/auto/testing/deliveryWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  type RuntimeWorld,
} from '../../../../../store/runtime/auto/testing/runtimeWorld';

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
  it('opens a new request in the run graph, with its own You marker', async () => {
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
    expect(runRequestCountOf({ view })).toBe(2);
    expect(youMarkerOf({ view, requestIndex: 1 }).title).toContain(FOLLOW_UP);
    const text = withAssistantPart({ words: '', part: FOLLOW_UP, isWhole: true });
    const written = {
      ...view,
      requests: (view.requests ?? []).map((request) => ({ ...request, text })),
    };
    expect(youMarkerOf({ view: written, requestIndex: 1 }).title).toMatch(
      new RegExp(`^Fido · .* · ${FOLLOW_UP}$`),
    );
    const boundaries = requestBoundariesOf({ messages: view.requests });
    expect(
      [...view.delegations]
        .sort((first, second) => first.createdAt - second.createdAt)
        .map((delegation) => requestIndexOf({ boundaries, at: delegation.createdAt })),
    ).toEqual([0, 1]);
    expect(world.errors).toEqual([]);
  });
});
