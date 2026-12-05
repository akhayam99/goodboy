import { describe, expect, it } from 'vitest';
import type { AutoLevel } from '@goodboy/core/auto';
import { listAutoDelegations, setSetting } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { writeAutoLevel } from '../level/writeAutoLevel';
import {
  batchInput,
  childInput,
  makeAutoWorld,
  planRef,
  registerPlan,
  WORLD_TREE,
  type AutoWorld,
} from '../testing/autoWorld';

const SESSION = { sessionId: AUTO_SEED_SESSION };

type AdmitParams = {
  readonly world: AutoWorld;
  readonly role: 'scout' | 'implementer';
  readonly hasPlan: boolean;
};

const admitOne = async ({ world, role, hasPlan }: AdmitParams) => {
  const outcome = await world.scheduler.admit(
    batchInput({
      children: [
        childInput({
          key: role,
          role,
          inputArtifacts: hasPlan ? [planRef({ id: 'plan-acme', revision: 1 })] : [],
        }),
      ],
    }),
  );
  const rows = await listAutoDelegations({ db: world.db, treeId: WORLD_TREE });
  return {
    kind: outcome.kind === 'refused' ? outcome.code : outcome.kind,
    state: rows[0]?.state ?? null,
  };
};

type LevelWorldParams = {
  readonly level: AutoLevel;
};

const planWorld = async ({ level }: LevelWorldParams): Promise<AutoWorld> => {
  const world = await makeAutoWorld({
    agentIds: ['agent-planner'],
    planIds: [{ id: 'plan-acme', agentId: 'agent-planner' }],
  });
  await registerPlan({ world, id: 'plan-acme', agentId: 'agent-planner' });
  await writeAutoLevel({ db: world.db, target: SESSION, level });
  return world;
};

const levelWorld = async ({ level }: LevelWorldParams): Promise<AutoWorld> => {
  const world = await makeAutoWorld();
  await writeAutoLevel({ db: world.db, target: SESSION, level });
  return world;
};

describe('admission reads the rows of the level', () => {
  it.each([
    [1, 'awaiting_confirm'],
    [2, 'accepted'],
    [5, 'accepted'],
  ] as const)('starts a reader at level %s as %s', async (level, state) => {
    const world = await levelWorld({ level });
    expect(await admitOne({ world, role: 'scout', hasPlan: false })).toEqual({
      kind: 'accepted',
      state,
    });
  });

  it.each([
    [2, 'awaiting_confirm'],
    [3, 'accepted'],
    [4, 'accepted'],
  ] as const)('starts a writer at level %s as %s', async (level, state) => {
    const world = await levelWorld({ level });
    expect(await admitOne({ world, role: 'implementer', hasPlan: false })).toEqual({
      kind: 'accepted',
      state,
    });
  });

  it.each([
    [3, { kind: 'artifact_unapproved', state: null }],
    [4, { kind: 'accepted', state: 'accepted' }],
  ] as const)('gates a writer on an unapproved plan at level %s', async (level, expected) => {
    const world = await planWorld({ level });
    expect(await admitOne({ world, role: 'implementer', hasPlan: true })).toEqual(expected);
  });

  it.each([[null], ['true'], ['false']] as const)(
    'reads the level whatever the old Work switch row says (%s)',
    async (oldSwitch) => {
      const world = await levelWorld({ level: 1 });
      if (oldSwitch !== null) {
        await setSetting(world.db, 'work.enabled', oldSwitch);
      }
      expect(await admitOne({ world, role: 'scout', hasPlan: false })).toEqual({
        kind: 'accepted',
        state: 'awaiting_confirm',
      });
    },
  );
});
