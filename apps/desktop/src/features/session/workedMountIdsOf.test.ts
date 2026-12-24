// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type Agent,
  type AgentId,
  type MountId,
  type SessionMountView,
} from '@goodboy/types';
import { aProject, anAgent } from '@goodboy/types/testing';
import type { AutoTreeView } from '../../store/slices/auto-view/state';
import {
  aDelegation,
  aView,
  FIXTURE_ROOT,
  FIXTURE_SESSION,
} from '../auto/testing/autoViewFixtures';
import { branchGroupsOf } from './branchGroupsOf';
import { sessionRunsOf } from './sessionRunsOf';
import { aMountView } from './testing/aMountView';
import type { TouchedMountIds } from './touchedMountIdsOf';

const PAYMENTS = aProject({ name: 'payments-api' });
const LEDGER = aProject({ name: 'ledger-core' });

const API = aMountView({
  key: 'api',
  sessionId: FIXTURE_SESSION,
  projectId: PAYMENTS.id,
  projectName: 'payments-api',
  branch: 'fix/duplicate-credit',
});
const BOOKS = aMountView({
  key: 'books',
  sessionId: FIXTURE_SESSION,
  projectId: LEDGER.id,
  projectName: 'ledger-core',
  branch: 'rec/2-backfill',
});
const OLD_API: SessionMountView = {
  ...aMountView({
    key: 'api-old',
    sessionId: FIXTURE_SESSION,
    projectId: PAYMENTS.id,
    projectName: 'payments-api',
    branch: 'fix/duplicate-credit',
    isAttached: false,
  }),
};
const REPLACED = brandId<MountId>({ value: 'mount-replaced' });

const lead = () => anAgent({ id: FIXTURE_ROOT, kind: 'auto', status: 'completed' });

type ChildParams = {
  readonly key: string;
  readonly mountId?: MountId;
};

const childOf = ({ key, mountId }: ChildParams): Agent =>
  anAgent({
    id: brandId<AgentId>({ value: `agent-${key}` }),
    parentAgentId: FIXTURE_ROOT,
    status: 'completed',
    ...(mountId !== undefined && { mountId }),
  });

type SentParams = {
  readonly key: string;
  readonly mountId: MountId;
  readonly mount: SessionMountView;
};

const sentTo = ({ key, mountId, mount }: SentParams): AutoDelegation => ({
  ...aDelegation({ key, role: 'implementer', state: 'settled', outcome: 'completed' }),
  target: { mountId, projectId: mount.projectId, branch: mount.branch },
});

type GroupParams = {
  readonly agents: ReadonlyArray<Agent>;
  readonly autoViews?: ReadonlyArray<AutoTreeView>;
  readonly mounts?: ReadonlyArray<SessionMountView>;
  readonly touchedMountIds?: TouchedMountIds;
};

const runIdsByKey = ({
  agents,
  autoViews = [],
  mounts = [API, BOOKS],
  touchedMountIds,
}: GroupParams): Readonly<Record<string, ReadonlyArray<string>>> =>
  Object.fromEntries(
    branchGroupsOf({
      runs: sessionRunsOf({
        agents,
        autoViews,
        kindOverride: {},
        questions: [],
        rootTurns: {},
        turnByAgentId: new Map(),
        mounts,
        projects: [PAYMENTS, LEDGER],
        ...(touchedMountIds !== undefined && { touchedMountIds }),
      }),
      mounts: [],
    }).map((group) => [group.key, group.runs.map((run) => run.id)]),
  );

const keyOf = (mount: SessionMountView): string => `mount:${mount.id}`;

describe('the runs of a branch', () => {
  it('finds a finished Lead whose helper worked in a folder that was replaced', () => {
    const view = aView({
      phase: 'done',
      delegations: [sentTo({ key: 'fixer', mountId: REPLACED, mount: API })],
    });

    expect(runIdsByKey({ agents: [lead(), childOf({ key: 'fixer' })], autoViews: [view] })).toEqual(
      { [keyOf(API)]: [FIXTURE_ROOT] },
    );
  });

  it('puts a Lead that worked on two branches on both, once each', () => {
    const view = aView({
      phase: 'done',
      delegations: [
        sentTo({ key: 'fixer', mountId: REPLACED, mount: API }),
        sentTo({ key: 'tester', mountId: API.id, mount: API }),
        sentTo({ key: 'backfill', mountId: BOOKS.id, mount: BOOKS }),
      ],
    });

    expect(
      runIdsByKey({
        agents: [
          lead(),
          childOf({ key: 'fixer' }),
          childOf({ key: 'tester', mountId: API.id }),
          childOf({ key: 'backfill', mountId: BOOKS.id }),
        ],
        autoViews: [view],
      }),
    ).toEqual({ [keyOf(API)]: [FIXTURE_ROOT], [keyOf(BOOKS)]: [FIXTURE_ROOT] });
  });

  it('follows the target of a delegation when its helper was recorded elsewhere', () => {
    const view = aView({
      delegations: [sentTo({ key: 'fixer', mountId: BOOKS.id, mount: BOOKS })],
    });

    expect(
      runIdsByKey({
        agents: [lead(), childOf({ key: 'fixer', mountId: API.id })],
        autoViews: [view],
      }),
    ).toEqual({ [keyOf(API)]: [FIXTURE_ROOT], [keyOf(BOOKS)]: [FIXTURE_ROOT] });
  });

  it('files a run of a detached folder under the folder that took over its branch, once', () => {
    const agent = anAgent({ mountId: OLD_API.id, status: 'completed' });

    expect(
      runIdsByKey({
        agents: [agent],
        mounts: [OLD_API, API, BOOKS],
        touchedMountIds: new Map([[agent.id, [OLD_API.id]]]),
      }),
    ).toEqual({ [keyOf(API)]: [agent.id] });
  });

  it('reads the branch of a turn in a replaced folder from the delegation that names it', () => {
    const view = aView({
      delegations: [sentTo({ key: 'fixer', mountId: REPLACED, mount: API })],
    });
    const other = anAgent({ status: 'completed' });

    expect(
      runIdsByKey({
        agents: [lead(), childOf({ key: 'fixer' }), other],
        autoViews: [view],
        touchedMountIds: new Map([[other.id, [REPLACED]]]),
      })[keyOf(API)],
    ).toEqual(expect.arrayContaining([FIXTURE_ROOT, other.id]));
  });

  it('leaves a Lead off the branch a folder switched to after its helper was done', () => {
    const switched: SessionMountView = { ...API, branch: 'fix/credit-v2' };
    const view = aView({
      phase: 'done',
      delegations: [
        sentTo({ key: 'fixer', mountId: API.id, mount: API }),
        sentTo({ key: 'backfill', mountId: BOOKS.id, mount: BOOKS }),
      ],
    });

    const byKey = runIdsByKey({
      agents: [lead(), childOf({ key: 'fixer' }), childOf({ key: 'backfill', mountId: BOOKS.id })],
      autoViews: [view],
      mounts: [switched, BOOKS],
    });

    expect(byKey[keyOf(BOOKS)]).toEqual([FIXTURE_ROOT]);
    expect(byKey[keyOf(switched)]).toBeUndefined();
    expect(Object.values(byKey)).toEqual([[FIXTURE_ROOT], [FIXTURE_ROOT]]);
  });

  it('keeps a branch of the same name in another project apart', () => {
    const twin: SessionMountView = { ...BOOKS, branch: API.branch };
    const view = aView({
      delegations: [sentTo({ key: 'fixer', mountId: REPLACED, mount: twin })],
    });

    expect(
      runIdsByKey({
        agents: [lead(), childOf({ key: 'fixer' })],
        autoViews: [view],
        mounts: [API, twin],
      }),
    ).toEqual({ [keyOf(twin)]: [FIXTURE_ROOT] });
  });
});
