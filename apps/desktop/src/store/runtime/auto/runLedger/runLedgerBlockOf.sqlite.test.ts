import { describe, expect, it } from 'vitest';
import { RUN_LEDGER_HEADER } from '@goodboy/core/auto';
import { saveSessionDecisions } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type IsoDateTime } from '@goodboy/types';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const WRITER = {
  children: [
    {
      role: 'implementer',
      title: 'Add the export',
      task: 'add the export to ledger-core',
      reason: 'a change to the code',
      mount: 'mount-ledger-core',
    },
  ],
};

const NOW = brandId<IsoDateTime>({ value: '2026-12-18T10:00:00.000Z' });

const startedWithDecision = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await saveSessionDecisions({
    db: world.state.world.db,
    decisions: [
      {
        id: 'decision-3',
        sessionId: AUTO_SEED_SESSION,
        number: 3,
        text: 'The export lives in ledger-core, never in notify-relay',
        why: null,
        status: 'active',
        replacedBy: null,
        author: 'user',
        agentId: null,
        turnOrdinal: null,
        reason: null,
        closedBy: null,
        closedByAgentId: null,
        previousText: null,
        rewordedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  });
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  await autoDelegates({ world, spec: WRITER });
  await autoTurnEnds({ world });
  return world;
};

describe('the run ledger of a Lead turn', () => {
  it('comes last, names the goal, the finished agent and the decision', async () => {
    const world = await startedWithDecision();
    const turn = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: `Added the export.\n<<step-done id="${turn?.childAgentId}">>`,
    });

    const text = world.state.ports.autoTurns[1]?.text ?? '';
    const ledger = text.slice(text.indexOf(RUN_LEDGER_HEADER));
    expect(text.indexOf(RUN_LEDGER_HEADER)).toBeGreaterThan(
      text.indexOf('RESULTS FROM YOUR AGENTS'),
    );
    expect(ledger).toContain('GOAL: ship the ledger export');
    expect(ledger).toContain('"Add the export"');
    expect(ledger).toContain('implementer');
    expect(ledger).toContain(
      'DECIDED BY THE USER\n- D3 The export lives in ledger-core, never in notify-relay',
    );
    expect(text.trimEnd().endsWith(ledger.trimEnd())).toBe(true);
  });
});
