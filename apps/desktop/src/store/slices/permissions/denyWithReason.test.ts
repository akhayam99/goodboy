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
vi.mock('../../../shared/platform/isOffered', () => ({ isOffered: () => true }));
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../storyHarness')).permissionsModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentId, AttachmentInput, ProviderRunId, SessionId, TurnEvent } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import type { SendTurnInput } from '../turn/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  STORY_NOW,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const AGENT_ID = 'agent-1' as AgentId;
const RUN_ID = 'run-1' as ProviderRunId;
const session = aSession({ goal: 'Refund the duplicate payout' });
const SESSION_ID: SessionId = session.id;

type FollowUp = { readonly agentId?: AgentId; readonly content: string };

let filesOf: ReadonlyArray<string>;

let useAppStore: StoryStore;
let followUps: FollowUp[];
let rowsOf: Array<Pick<SendTurnInput, 'rowOrigin' | 'userText'>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ browser_saves_close: null });
  followUps = [];
  rowsOf = [];
  filesOf = [];
  useAppStore.setState({
    sessions: [session],
    sendTurn: async (input) => {
      followUps.push({ agentId: input.agentId, content: input.content });
      rowsOf.push({ rowOrigin: input.rowOrigin, userText: input.userText });
      filesOf = (input.attachments ?? []).map((file) => file.fileName);
      return { blockedOverBudget: false };
    },
  });
});

const deny = (params: {
  readonly toolUseId: string;
  readonly reason: string;
  readonly attachments?: ReadonlyArray<AttachmentInput>;
}) =>
  useAppStore.getState().denyWithReason({
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    toolName: 'Bash',
    runId: RUN_ID,
    ...params,
  });

const denialsOf = (): ReadonlyArray<{ readonly toolUseId: string; readonly scope?: string }> =>
  (useAppStore.getState().transcripts[AGENT_ID] ?? [])
    .filter(
      (event): event is Extract<TurnEvent, { kind: 'permission_decision' }> =>
        event.kind === 'permission_decision' && event.decision === 'deny',
    )
    .map((event) => ({ toolUseId: event.toolUseId, scope: event.scope }));

type AskParams = {
  readonly toolUseId: string;
};

const askOf = ({ toolUseId }: AskParams): TurnEvent => ({
  kind: 'permission_request',
  runId: RUN_ID,
  toolUseId,
  toolName: 'Bash',
  input: { command: 'pnpm test' },
  at: STORY_NOW,
});

const seedTwoAsks = (): void => {
  useAppStore.setState({
    transcripts: { [AGENT_ID]: [askOf({ toolUseId: 'tu-8' }), askOf({ toolUseId: 'tu-9' })] },
    agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: STORY_NOW } },
  });
};

type FileParams = {
  readonly fileName: string;
};

const fileOf = ({ fileName }: FileParams): AttachmentInput => ({
  id: fileName,
  fileName,
  mimeType: 'text/csv',
  dataBase64: 'aGk=',
});

describe('denyWithReason', () => {
  it('denies this call only and tells the agent why in the same session', async () => {
    await deny({ toolUseId: 'tu-1', reason: 'this would touch production data' });

    expect(denialsOf()).toEqual([{ toolUseId: 'tu-1', scope: 'once' }]);
    expect(storySpies.invokePermissionRuleUpsert).not.toHaveBeenCalled();
    expect(followUps).toEqual([
      { agentId: AGENT_ID, content: 'Denied Bash. this would touch production data' },
    ]);
  });

  it.each([
    ['No, do not save.', 1],
    ['  ', 0],
  ])('closes the open save of the browser when he writes "%s"', async (reason, closes) => {
    await deny({ toolUseId: 'tu-9', reason });

    const closed = storySpies.tauriInvoke.mock.calls.filter(
      ([command]) => command === 'browser_saves_close',
    );
    expect(closed).toHaveLength(closes);
  });

  it('marks the row as a permission answer that carries only the words of the user', async () => {
    await deny({ toolUseId: 'tu-5', reason: ' rename the guard ' });
    await deny({ toolUseId: 'tu-6', reason: '' });

    expect(rowsOf).toEqual([
      { rowOrigin: 'permission', userText: 'rename the guard' },
      { rowOrigin: 'permission', userText: undefined },
    ]);
  });

  it('writes no rule and tells the agent the denial covers one call when no reason is given', async () => {
    await deny({ toolUseId: 'tu-2', reason: '   ' });

    expect(denialsOf()).toEqual([{ toolUseId: 'tu-2', scope: 'once' }]);
    expect(storySpies.invokePermissionRuleUpsert).not.toHaveBeenCalled();
    expect(followUps).toEqual([
      {
        agentId: AGENT_ID,
        content:
          'Denied Bash for this one call. Do not run it; carry on another way, or say what you need.',
      },
    ]);
  });

  it('hands the files with the reason to the next turn of the agent', async () => {
    await deny({
      toolUseId: 'tu-7',
      reason: 'use this export',
      attachments: [
        {
          id: 'file-1',
          fileName: 'harborline-ledger.csv',
          mimeType: 'text/csv',
          dataBase64: 'aGk=',
        },
      ],
    });

    expect(filesOf).toEqual(['harborline-ledger.csv']);
  });

  it('keeps the files of a denial that waits for the rest of its batch, up to the turn', async () => {
    seedTwoAsks();

    await deny({
      toolUseId: 'tu-8',
      reason: 'use this export',
      attachments: [fileOf({ fileName: 'harborline-ledger.csv' })],
    });
    expect(followUps).toEqual([]);
    await deny({
      toolUseId: 'tu-9',
      reason: 'and this one',
      attachments: [fileOf({ fileName: 'northwind-payouts.csv' })],
    });

    expect(filesOf).toEqual(['harborline-ledger.csv', 'northwind-payouts.csv']);
  });

  it('sends the files of a held denial when the last ask of the batch is allowed', async () => {
    seedTwoAsks();

    await deny({
      toolUseId: 'tu-8',
      reason: 'use this export',
      attachments: [fileOf({ fileName: 'harborline-ledger.csv' })],
    });
    await useAppStore.getState().allowAndContinue({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-9',
      toolName: 'Bash',
      input: { command: 'pnpm test' },
      runId: RUN_ID,
    });

    expect(filesOf).toEqual(['harborline-ledger.csv']);
  });

  it('does not pile a second turn onto one already running', async () => {
    useAppStore.setState({
      agentTurnState: { [AGENT_ID]: { kind: 'running', runId: RUN_ID, startedAt: STORY_NOW } },
    });

    await deny({ toolUseId: 'tu-3', reason: 'wait for the tests first' });

    expect(denialsOf()).toEqual([{ toolUseId: 'tu-3', scope: 'once' }]);
    expect(followUps).toEqual([]);
  });

  it('leaves the next call of the same tool free to ask again', async () => {
    await deny({ toolUseId: 'tu-4', reason: '' });

    expect(storySpies.invokePermissionAuditInsert).toHaveBeenCalledWith(
      expect.objectContaining({ toolUseId: 'tu-4', decision: 'deny', decidedBy: 'user' }),
    );
    expect(storySpies.invokePermissionRuleUpsert).not.toHaveBeenCalled();
  });
});
