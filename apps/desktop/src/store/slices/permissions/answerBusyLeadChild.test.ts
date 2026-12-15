vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  registerAutoChildTurnPort,
  type AutoChildTurnParams,
  type AutoChildTurnPort,
} from '../../../features/auto/autoChildTurnPort';
import { routeAutoChildTurn } from '../../runtime/auto/talk/routeAutoChildTurn';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

const LEAD_ID = brandId<AgentId>({ value: 'agent-lead' });
const CHILD_ID = brandId<AgentId>({ value: 'agent-implementer' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-1' });
const ASKED_AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const STARTED_AT = brandId<IsoDateTime>({ value: '2026-11-06T09:59:00.000Z' });
const session = aSession({ goal: 'Reinstall the notify-relay dependencies' });
const SESSION_ID: SessionId = session.id;

const ask: TurnEvent = {
  kind: 'permission_request',
  runId: RUN_ID,
  toolUseId: 'tu-1',
  toolName: 'Bash',
  input: { command: 'gh api repos/harborline/ledger-core' },
  at: ASKED_AT,
};

const target = {
  sessionId: SESSION_ID,
  agentId: CHILD_ID,
  toolUseId: 'tu-1',
  toolName: 'Bash',
  runId: RUN_ID,
};

let useAppStore: StoryStore;
let reaching: Array<AutoChildTurnParams>;
let busyAnswers: number;
const reportError = vi.fn(async () => undefined);

const port: AutoChildTurnPort = async (params) => {
  reaching.push(params);
  if (busyAnswers > 0) {
    busyAnswers -= 1;
    return { kind: 'working' };
  }
  return { kind: 'continued' };
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  reaching = [];
  busyAnswers = 0;
  reportError.mockClear();
  registerAutoChildTurnPort({ port });
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: {
      [SESSION_ID]: [
        anAgent({ id: LEAD_ID, sessionId: SESSION_ID, kind: 'auto', name: 'Lead' }),
        anAgent({
          id: CHILD_ID,
          sessionId: SESSION_ID,
          kind: 'implementer',
          name: 'Implementer',
          parentAgentId: LEAD_ID,
        }),
      ],
    },
    transcripts: { [CHILD_ID]: [ask] },
    agentTurnState: { [CHILD_ID]: { kind: 'running', runId: RUN_ID, startedAt: STARTED_AT } },
    reportError,
    sendTurn: (input) =>
      routeAutoChildTurn({ get: useAppStore.getState, input }).then(
        (routed) => routed ?? { blockedOverBudget: false },
      ),
  });
});

afterEach(() => {
  registerAutoChildTurnPort({ port: null });
});

describe('a permission answer to a Lead child that is mid-turn', () => {
  it('Allow reaches the child and shows no did-not-reach toast', async () => {
    busyAnswers = 1;

    await useAppStore.getState().allowAndContinue({ ...target, input: ask.input });

    expect(reaching).toHaveLength(2);
    expect(reaching.at(-1)).toMatchObject({ agentId: CHILD_ID, isPermissionAnswer: true });
    expect(reaching.at(-1)?.permissionOnceAllows).toEqual([
      'Bash(gh api repos/harborline/ledger-core)',
    ]);
    expect(reportError).not.toHaveBeenCalled();
  });

  it('Deny with a reason reaches the child with the reason in the answer', async () => {
    busyAnswers = 1;
    useAppStore.setState({
      agentTurnState: { [CHILD_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
    });

    await useAppStore.getState().denyWithReason({ ...target, reason: 'Use the mirror instead' });

    expect(reaching.at(-1)).toMatchObject({ agentId: CHILD_ID, isPermissionAnswer: true });
    expect(reaching.at(-1)?.text).toContain('Use the mirror instead');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('keeps the old state and one error when the child never frees up, then a retry lands', async () => {
    busyAnswers = 2;

    await expect(
      useAppStore.getState().allowAndContinue({ ...target, input: ask.input }),
    ).rejects.toThrow('still finishing its turn');
    expect(reportError).toHaveBeenCalledTimes(1);
    const decisions = (useAppStore.getState().transcripts[CHILD_ID] ?? []).filter(
      (event) => event.kind === 'permission_decision',
    );
    expect(decisions).toHaveLength(0);

    await useAppStore.getState().allowAndContinue({ ...target, input: ask.input });

    const landed = (useAppStore.getState().transcripts[CHILD_ID] ?? []).filter(
      (event) => event.kind === 'permission_decision',
    );
    expect(landed).toHaveLength(1);
  });
});

describe('a real new message to a busy Lead child', () => {
  it('is held for the queue, not sent into the running turn', async () => {
    busyAnswers = 1;

    const result = await useAppStore.getState().sendTurn({
      sessionId: SESSION_ID,
      agentId: CHILD_ID,
      content: 'Also read the notify-relay callers',
      origin: 'operator',
    });

    expect(result).toEqual({ blockedOverBudget: false, isChildBusy: true });
    expect(reportError).not.toHaveBeenCalled();
  });
});
