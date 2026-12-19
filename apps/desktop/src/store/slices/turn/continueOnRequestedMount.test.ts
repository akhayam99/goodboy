import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoAttempt, AutoDelegation } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { clearMountContinuations, queueMountContinuation } from './mountContinuations';
import { continueOnRequestedMount } from './continueOnRequestedMount';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

type DbState = { delegation: unknown; attempts: ReadonlyArray<unknown> };

const dbState = vi.hoisted((): DbState => ({ delegation: null, attempts: [] }));

vi.mock('@goodboy/db', async () =>
  (await import('../../storyHarness')).dbModuleMock({
    getLatestAutoDelegationOfChild: vi.fn(async () => dbState.delegation),
    listAutoAttemptsOfDelegation: vi.fn(async () => dbState.attempts),
  }),
);

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const CHILD = brandId<AgentId>({ value: 'agent-child' });
const MOUNT = brandId<MountId>({ value: 'mount-payments-api' });

const paymentsMount: SessionProjectMount = {
  mountId: MOUNT,
  sessionId: SESSION,
  projectId: brandId<ProjectId>({ value: 'project-payments-api' }),
  mountName: 'payments-api',
  worktreePath: '/w/pay',
  lastWorktreePath: null,
  repoRoot: '/r/pay',
  branch: 'fix/pay-1',
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const attemptIn = ({ state }: Readonly<{ state: AutoAttempt['state'] }>) => ({ state });

const delegation: Pick<AutoDelegation, 'id'> = { id: brandId({ value: 'delegation-1' }) };

const queueFork = () =>
  queueMountContinuation({
    continuation: {
      operationId: 'op-1',
      sessionId: SESSION,
      mountId: MOUNT,
      mountName: 'payments-api',
      branch: 'fix/pay-1',
      worktreePath: '/w/pay',
      origin: 'fork',
    },
  });

const input = { sessionId: SESSION, agentId: CHILD, content: 'x' };

const makeRun = () => vi.fn(async () => ({ blockedOverBudget: false }));

describe('continueOnRequestedMount', () => {
  beforeEach(async () => {
    await resetStoryStore();
    clearMountContinuations();
    dbState.delegation = delegation;
    dbState.attempts = [];
    store.setState({
      sessionProjectMounts: { [SESSION]: [paymentsMount] },
      setSessionActiveMount: vi.fn(async () => undefined),
    });
  });

  it('runs no turn for a Lead child whose attempts have all ended', async () => {
    dbState.attempts = [attemptIn({ state: 'ended' })];
    queueFork();
    const run = makeRun();
    await continueOnRequestedMount({ get: store.getState, run, input });
    expect(run).not.toHaveBeenCalled();
  });

  it('continues a Lead child with an open attempt', async () => {
    dbState.attempts = [attemptIn({ state: 'ended' }), attemptIn({ state: 'running' })];
    queueFork();
    const run = makeRun();
    await continueOnRequestedMount({ get: store.getState, run, input });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('continues an agent that is not a Lead child', async () => {
    dbState.delegation = null;
    queueFork();
    const run = makeRun();
    await continueOnRequestedMount({ get: store.getState, run, input });
    expect(run).toHaveBeenCalledTimes(1);
  });
});
