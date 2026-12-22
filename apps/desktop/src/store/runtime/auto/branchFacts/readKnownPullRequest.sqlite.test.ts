import { describe, expect, it } from 'vitest';
import { upsertMountPullRequestLink } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type IsoDateTime, type MountId, type MountPullRequestLink } from '@goodboy/types';
import { readKnownPullRequest } from './readKnownPullRequest';
import type { SeenState } from './pullRequestsOfBranch';
import { LEDGER_MOUNT } from '../testing/fakePorts';
import { makeRuntimeWorld } from '../testing/runtimeWorld';

const MOUNT = brandId<MountId>({ value: LEDGER_MOUNT.id });
const NOW = brandId<IsoDateTime>({ value: '2026-12-14T10:00:00.000Z' });

type LinkParams = {
  readonly state: MountPullRequestLink['state'];
};

const linkOf = ({ state }: LinkParams): MountPullRequestLink => ({
  id: 'link-ledger-core-421',
  mountId: MOUNT,
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/ledger-core',
  prNumber: 421,
  headBranch: LEDGER_MOUNT.branch,
  baseBranch: 'main',
  url: 'https://github.com/harborline/ledger-core/pull/421',
  state,
  snapshot: null,
  lastObservedAt: NOW,
  createdAt: NOW,
  updatedAt: NOW,
});

type StateParams = {
  readonly pr: Readonly<{
    number: number;
    url: string;
    state: string;
    headBranch: string;
    checks: 'pending' | 'success' | 'failure' | null;
  }> | null;
};

const storeOf = ({ pr }: StateParams): (() => SeenState) => {
  const state: SeenState = { mountGithub: pr === null ? {} : { [MOUNT]: { pr } } };
  return () => state;
};

describe('the pull request the app already knows for a mount', () => {
  it('reads the live pull request from the GitHub state with its checks', async () => {
    const world = await makeRuntimeWorld();
    const pr = {
      number: 421,
      url: 'https://x/421',
      state: 'open',
      headBranch: LEDGER_MOUNT.branch,
      checks: 'failure',
    } as const;

    expect(
      await readKnownPullRequest({
        db: world.state.world.db,
        getState: storeOf({ pr }),
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: LEDGER_MOUNT.branch },
      }),
    ).toEqual({ number: 421, url: 'https://x/421', state: 'open', checks: 'failure' });
  });

  it('falls back to the linked pull request of the mount when the state has none', async () => {
    const world = await makeRuntimeWorld();
    const db = world.state.world.db;
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ state: 'open' }),
    });

    expect(
      await readKnownPullRequest({
        db,
        getState: storeOf({ pr: null }),
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: LEDGER_MOUNT.branch },
      }),
    ).toMatchObject({ number: 421, state: 'open', checks: null });
  });

  it('knows nothing of a merged pull request', async () => {
    const world = await makeRuntimeWorld();
    const db = world.state.world.db;
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ state: 'merged' }),
    });

    expect(
      await readKnownPullRequest({
        db,
        getState: storeOf({ pr: null }),
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: LEDGER_MOUNT.branch },
      }),
    ).toBeNull();
  });

  it('knows nothing of an open pull request of another branch of the mount', async () => {
    const world = await makeRuntimeWorld();
    const db = world.state.world.db;
    await upsertMountPullRequestLink({
      db,
      sessionId: AUTO_SEED_SESSION,
      link: linkOf({ state: 'open' }),
    });
    const pr = {
      number: 421,
      url: 'https://x/421',
      state: 'open',
      headBranch: LEDGER_MOUNT.branch,
      checks: null,
    } as const;

    expect(
      await readKnownPullRequest({
        db,
        getState: storeOf({ pr }),
        params: { sessionId: AUTO_SEED_SESSION, mountId: MOUNT, branch: 'ak/ledger-audit' },
      }),
    ).toBeNull();
  });
});
