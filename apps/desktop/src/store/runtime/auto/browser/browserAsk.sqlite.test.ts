import { describe, expect, it } from 'vitest';
import { listAutoDelegations } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { writeAutoLevel } from '../level/writeAutoLevel';
import {
  autoDelegates,
  autoTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const target = { sessionId: AUTO_SEED_SESSION };

const analytics = {
  job: 'scout',
  brief: 'read why the traffic fell',
  browser: 'https://analytics.acme.test/reports?range=7d',
};

type SetupParams = {
  readonly text?: string;
};

const setup = async ({
  text = 'look at our analytics',
}: SetupParams = {}): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await writeAutoLevel({ db: world.state.world.db, target, level: 5 });
  await userSays({ world, id: 'outbox-acme', text });
  return world;
};

const rowsOf = ({ world }: { readonly world: RuntimeWorld }) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

describe('a scout asked to work in the browser', () => {
  it('waits for the click at the top level and starts nothing', async () => {
    const world = await setup();
    await autoDelegates({ world, spec: [analytics] });
    await autoTurnEnds({ world });
    await world.runtime.drive(world.treeId);

    expect(await rowsOf({ world })).toMatchObject([
      {
        role: 'scout',
        state: 'awaiting_confirm',
        request: {
          browser: { url: 'https://analytics.acme.test/', site: 'https://analytics.acme.test' },
        },
      },
    ]);
    expect(world.state.ports.childTurns).toHaveLength(0);
  });

  it('keeps the whole address only when the person wrote it', async () => {
    const world = await setup({
      text: 'look at https://analytics.acme.test/reports?range=7d and say why',
    });
    await autoDelegates({ world, spec: [analytics] });

    expect((await rowsOf({ world }))[0]?.request['browser']).toEqual({
      url: 'https://analytics.acme.test/reports?range=7d',
      site: 'https://analytics.acme.test',
    });
  });

  it('refuses a second one in the same batch and names the first', async () => {
    const world = await setup();
    const outcome = await autoDelegates({
      world,
      spec: [
        { ...analytics, title: 'Read the traffic' },
        { ...analytics, browser: 'https://github.com' },
      ],
    });

    expect(outcome.data).toMatchObject({
      accepted: true,
      notStarted: [
        { slot: 1, code: 'browser_busy', message: expect.stringContaining('Read the traffic') },
      ],
    });
    expect(await rowsOf({ world })).toHaveLength(1);
  });

  it('refuses a second one while the first works', async () => {
    const world = await setup();
    await autoDelegates({ world, spec: [{ ...analytics, title: 'Read the traffic' }] });
    const [first] = await rowsOf({ world });
    await world.state.world.db.execute(
      "UPDATE auto_delegations SET state = 'running' WHERE id = ?",
      [first?.id],
    );
    const outcome = await autoDelegates({
      world,
      requestId: 'request-2',
      spec: [{ ...analytics, browser: 'https://github.com' }],
    });

    expect(outcome).toMatchObject({ isOk: false, code: 'browser_busy' });
    expect(outcome.error).toContain('Read the traffic');
  });

  it('says so and starts nothing where the browser cannot act', async () => {
    const world = await setup();
    world.state.ports.setBrowser({ canWork: false });
    const outcome = await autoDelegates({ world, spec: [analytics] });

    expect(outcome).toMatchObject({
      isOk: false,
      code: 'spec_invalid',
      error: expect.stringContaining('not available on this computer'),
    });
    expect(await rowsOf({ world })).toHaveLength(0);
  });
});
