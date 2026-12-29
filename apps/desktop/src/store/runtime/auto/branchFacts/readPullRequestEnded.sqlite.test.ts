import { describe, expect, it } from 'vitest';
import { upsertMountPullRequestLink } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type IsoDateTime, type MountId, type MountPullRequestLink } from '@goodboy/types';
import { readPullRequestEnded } from './readPullRequestEnded';
import type { SeenState } from './pullRequestsOfBranch';
import { LEDGER_MOUNT } from '../testing/fakePorts';
import { makeRuntimeWorld } from '../testing/runtimeWorld';

const MOUNT = brandId<MountId>({ value: LEDGER_MOUNT.id });
const NOW = brandId<IsoDateTime>({ value: '2026-12-14T10:00:00.000Z' });

type HostParams = {
  readonly provider: MountPullRequestLink['provider'];
  readonly host: string;
  readonly repoSlug: string;
};

const HOSTS: ReadonlyArray<HostParams> = [
  { provider: 'github', host: 'github.com', repoSlug: 'harborline/ledger-core' },
  { provider: 'gitlab', host: 'gitlab.com', repoSlug: 'harborline/ledger-core' },
  { provider: 'bitbucket', host: 'bitbucket.org', repoSlug: 'harborline/ledger-core' },
];

type LinkParams = HostParams & {
  readonly id: string;
  readonly number: number;
  readonly state: MountPullRequestLink['state'];
};

const linkOf = ({
  id,
  number,
  state,
  provider,
  host,
  repoSlug,
}: LinkParams): MountPullRequestLink => ({
  id,
  mountId: MOUNT,
  provider,
  host,
  repoSlug,
  prNumber: number,
  headBranch: LEDGER_MOUNT.branch,
  baseBranch: 'main',
  url: `https://${host}/${repoSlug}/${number}`,
  state,
  snapshot: null,
  lastObservedAt: NOW,
  createdAt: NOW,
  updatedAt: NOW,
});

const noState = (): SeenState => ({});

describe('a pull request that ended, on every host', () => {
  it.each(HOSTS)('reads a merged $provider pull request as merged', async (host) => {
    const world = await makeRuntimeWorld();
    const db = world.state.world.db;
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ ...host, id: 'link-1', number: 12, state: 'merged' }),
    });

    expect(
      await readPullRequestEnded({
        db,
        getState: noState,
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: LEDGER_MOUNT.branch },
      }),
    ).toEqual({ state: 'merged', number: 12 });
  });

  it.each(HOSTS)('reads a closed $provider pull request as closed', async (host) => {
    const world = await makeRuntimeWorld();
    const db = world.state.world.db;
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ ...host, id: 'link-1', number: 12, state: 'closed' }),
    });

    expect(
      await readPullRequestEnded({
        db,
        getState: noState,
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: LEDGER_MOUNT.branch },
      }),
    ).toEqual({ state: 'closed', number: 12 });
  });

  it('is not ended while a later pull request of the branch is open', async () => {
    const world = await makeRuntimeWorld();
    const db = world.state.world.db;
    const [host] = HOSTS;
    if (host === undefined) {
      throw new Error('no host');
    }
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ ...host, id: 'link-1', number: 12, state: 'merged' }),
    });
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ ...host, id: 'link-2', number: 13, state: 'open' }),
    });

    expect(
      await readPullRequestEnded({
        db,
        getState: noState,
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: LEDGER_MOUNT.branch },
      }),
    ).toBeNull();
  });

  it('is not ended when the branch has no pull request', async () => {
    const world = await makeRuntimeWorld();

    expect(
      await readPullRequestEnded({
        db: world.state.world.db,
        getState: noState,
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: LEDGER_MOUNT.branch },
      }),
    ).toBeNull();
  });

  it('is not ended when the pull request that ended belongs to another branch', async () => {
    const world = await makeRuntimeWorld();
    const db = world.state.world.db;
    const [host] = HOSTS;
    if (host === undefined) {
      throw new Error('no host');
    }
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ ...host, id: 'link-1', number: 12, state: 'merged' }),
    });
    const seen: SeenState = {
      mountGithub: {
        [MOUNT]: {
          pr: {
            number: 12,
            url: 'https://github.com/harborline/ledger-core/pull/12',
            state: 'merged',
            headBranch: LEDGER_MOUNT.branch,
            checks: null,
          },
        },
      },
    };

    expect(
      await readPullRequestEnded({
        db,
        getState: () => seen,
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: 'ak/ledger-audit' },
      }),
    ).toBeNull();
  });
});
