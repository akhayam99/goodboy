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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
  type TurnEvent,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';

const AGENT_ID = brandId<AgentId>({ value: 'agent-1' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-1' });
const ASKED_AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const session = aSession({ goal: 'Refund the duplicate payout' });
const SESSION_ID: SessionId = session.id;

type Resumed = {
  readonly sessionId: SessionId;
  readonly content: string;
  readonly permissionOnceAllows?: ReadonlyArray<string>;
};

let useAppStore: StoryStore;
let resumed: Resumed[];
let origins: Array<string | undefined>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resumed = [];
  origins = [];
  useAppStore.setState({
    sessions: [session],
    sendTurn: async (input) => {
      origins.push(input.rowOrigin);
      resumed.push({
        sessionId: input.sessionId,
        content: input.content,
        permissionOnceAllows: input.permissionOnceAllows,
      });
      return { blockedOverBudget: false };
    },
  });
});

const decisionsOf = (): ReadonlyArray<Extract<TurnEvent, { kind: 'permission_decision' }>> =>
  (useAppStore.getState().transcripts[AGENT_ID] ?? []).filter(
    (event): event is Extract<TurnEvent, { kind: 'permission_decision' }> =>
      event.kind === 'permission_decision',
  );

type AskParams = {
  readonly toolUseId: string;
  readonly command: string;
};

const askOf = ({ toolUseId, command }: AskParams): TurnEvent => ({
  kind: 'permission_request',
  runId: RUN_ID,
  toolUseId,
  toolName: 'Bash',
  input: { command },
  at: ASKED_AT,
});

const seedTwoAsks = (): void => {
  useAppStore.setState({
    transcripts: {
      [AGENT_ID]: [
        askOf({ toolUseId: 'tu-1', command: 'pnpm test' }),
        askOf({ toolUseId: 'tu-2', command: 'pnpm build' }),
      ],
    },
    agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
  });
};

const allow = async ({ toolUseId, command }: AskParams): Promise<void> => {
  await useAppStore.getState().allowAndContinue({
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    toolUseId,
    toolName: 'Bash',
    input: { command },
    runId: RUN_ID,
  });
};

const askTarget = (toolUseId: string) => ({
  sessionId: SESSION_ID,
  agentId: AGENT_ID,
  toolUseId,
  toolName: 'Bash',
  runId: RUN_ID,
});

describe('two asks of one agent', () => {
  it('holds the turn until the last ask is answered, then carries both answers', async () => {
    seedTwoAsks();

    await allow({ toolUseId: 'tu-1', command: 'pnpm test' });

    expect(resumed).toEqual([]);

    await allow({ toolUseId: 'tu-2', command: 'pnpm build' });

    expect(resumed).toHaveLength(1);
    expect(resumed[0]?.permissionOnceAllows).toEqual(['Bash(pnpm test)', 'Bash(pnpm build)']);
    expect(resumed[0]?.content).toContain('Permission for Bash is granted for this one call.');
  });

  it('tells the agent the denial it holds when the last ask is allowed', async () => {
    seedTwoAsks();

    await useAppStore.getState().denyWithReason({ ...askTarget('tu-1'), reason: 'Not the tests' });
    expect(resumed).toEqual([]);

    await allow({ toolUseId: 'tu-2', command: 'pnpm build' });

    expect(resumed[0]?.content).toContain('Denied Bash. Not the tests');
    expect(resumed[0]?.permissionOnceAllows).toEqual(['Bash(pnpm build)']);
  });

  it('carries the allow it holds through a last deny', async () => {
    seedTwoAsks();

    await allow({ toolUseId: 'tu-1', command: 'pnpm test' });
    await useAppStore.getState().denyWithReason({ ...askTarget('tu-2'), reason: 'No build' });

    expect(resumed).toHaveLength(1);
    expect(resumed[0]?.content).toContain('Denied Bash. No build');
    expect(resumed[0]?.permissionOnceAllows).toEqual(['Bash(pnpm test)']);
  });

  it('carries the allow it holds through a last rule', async () => {
    seedTwoAsks();

    await allow({ toolUseId: 'tu-1', command: 'pnpm test' });
    await useAppStore.getState().allowWithRule({
      ...askTarget('tu-2'),
      scope: 'session',
      pattern: { tool: 'Bash' },
    });

    expect(resumed).toHaveLength(1);
    expect(resumed[0]?.content).toContain('Retry the tool call that was blocked');
    expect(resumed[0]?.permissionOnceAllows).toEqual(['Bash(pnpm test)']);
  });

  it('carries the allow it holds through a last Never allow', async () => {
    seedTwoAsks();

    await allow({ toolUseId: 'tu-1', command: 'pnpm test' });
    await useAppStore.getState().neverAllowTool({
      ...askTarget('tu-2'),
      pattern: { tool: 'Bash' },
    });

    expect(resumed).toHaveLength(1);
    expect(resumed[0]?.content).toContain('Denied Bash for this one call.');
    expect(resumed[0]?.permissionOnceAllows).toEqual(['Bash(pnpm test)']);
  });
});

describe('a turn the app refuses', () => {
  const refuse = () => {
    useAppStore.setState({
      sendTurn: async () => ({ blockedOverBudget: true }),
      transcripts: { [AGENT_ID]: [askOf({ toolUseId: 'tu-1', command: 'pnpm test' })] },
      agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
    });
  };

  it('keeps the ask open when an allow is refused', async () => {
    refuse();

    await expect(allow({ toolUseId: 'tu-1', command: 'pnpm test' })).rejects.toThrow();

    expect(decisionsOf()).toEqual([]);
  });

  it('keeps the ask open when a deny is refused', async () => {
    refuse();

    await expect(
      useAppStore.getState().denyWithReason({ ...askTarget('tu-1'), reason: 'Not the tests' }),
    ).rejects.toThrow();

    expect(decisionsOf()).toEqual([]);
  });

  it('records the decision once the turn went through', async () => {
    useAppStore.setState({
      transcripts: { [AGENT_ID]: [askOf({ toolUseId: 'tu-1', command: 'pnpm test' })] },
      agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
    });

    await allow({ toolUseId: 'tu-1', command: 'pnpm test' });

    expect(decisionsOf()).toHaveLength(1);
  });
});

describe('neverAllowTool', () => {
  it('starts no turn for a lone ask and lets the queue go on', async () => {
    const drainAgentQueue = vi.fn(async () => undefined);
    useAppStore.setState({
      drainAgentQueue,
      transcripts: { [AGENT_ID]: [askOf({ toolUseId: 'tu-1', command: 'pnpm test' })] },
    });

    await useAppStore.getState().neverAllowTool({
      ...askTarget('tu-1'),
      pattern: { tool: 'Bash' },
    });

    expect(resumed).toEqual([]);
    expect(drainAgentQueue).toHaveBeenCalledWith({ sessionId: SESSION_ID, agentId: AGENT_ID });
  });
});

describe('allowAndContinue', () => {
  it('grants exactly the requested call and resumes the turn with the exact-command pattern', async () => {
    await useAppStore.getState().allowAndContinue({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-1',
      toolName: 'Bash',
      input: { command: 'pnpm test --filter ledger-core' },
      runId: RUN_ID,
    });

    expect(storySpies.invokePermissionAuditInsert).toHaveBeenCalledTimes(1);
    expect(storySpies.invokePermissionAuditInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        toolUseId: 'tu-1',
        toolName: 'Bash',
        decision: 'allow',
        decidedBy: 'user',
      }),
    );
    expect(resumed).toEqual([
      expect.objectContaining({
        sessionId: SESSION_ID,
        permissionOnceAllows: ['Bash(pnpm test --filter ledger-core)'],
      }),
    ]);
  });

  it('marks the resumed turn as a permission answer, never as a note', async () => {
    await useAppStore.getState().allowAndContinue({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-origin',
      toolName: 'Bash',
      input: { command: 'pnpm test' },
      runId: RUN_ID,
    });

    expect(origins).toEqual(['permission']);
  });

  it('records a once decision in the transcript before resuming', async () => {
    await useAppStore.getState().allowAndContinue({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-2',
      toolName: 'Edit',
      input: { file_path: '/repo/src/refund.ts' },
      runId: RUN_ID,
    });

    expect(
      decisionsOf().map(({ toolUseId, decision, scope }) => ({ toolUseId, decision, scope })),
    ).toEqual([{ toolUseId: 'tu-2', decision: 'allow', scope: 'once' }]);
    expect(resumed).toHaveLength(1);
  });
});

describe('allowAndContinue on an act with rule syntax in it', () => {
  it('sends the shown command as one exact act, never as a rule', async () => {
    await allow({ toolUseId: 'tu-1', command: 'echo a),Bash(*' });
    expect(resumed[0]?.permissionOnceAllows).toEqual([
      'exact:{"tool":"Bash","field":"command","value":"echo a),Bash(*"}',
    ]);
  });

  it('refuses it in a Read only session, starts no turn and leaves the ask open', async () => {
    useAppStore.setState({ sessions: [{ ...session, permissionMode: 'plan' }] });
    await expect(allow({ toolUseId: 'tu-1', command: 'rm build/*' })).rejects.toThrow(
      'while the session is Read only',
    );
    expect(resumed).toEqual([]);
    expect(decisionsOf()).toEqual([]);
  });

  it('refuses a command that names nothing', async () => {
    await expect(allow({ toolUseId: 'tu-1', command: '' })).rejects.toThrow(
      "doesn't say what it would act on",
    );
    expect(resumed).toEqual([]);
  });
});

type NameParams = {
  readonly toolUseId: string;
  readonly toolName: string;
};

describe('allowAndContinue for an agent that compares names only', () => {
  it('gives the name of the tool to that kind of agent, one ask or two', async () => {
    const request = ({ toolUseId, toolName }: NameParams) => ({
      kind: 'permission_request' as const,
      runId: RUN_ID,
      toolUseId,
      toolName,
      input: { command: 'pnpm test' },
      at: ASKED_AT,
    });
    const asks = [
      { toolUseId: 'tu-a', toolName: 'execute' },
      { toolUseId: 'tu-b', toolName: 'Shell(ls)' },
    ];
    useAppStore.setState({
      transcripts: { [AGENT_ID]: asks.map(request) },
      agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
      runRouting: {
        [AGENT_ID]: {
          [RUN_ID]: { provider: 'acp', model: 'mock-model', effort: null, route: null },
        },
      },
    });
    for (const ask of asks) {
      await useAppStore.getState().allowAndContinue({
        ...ask,
        sessionId: SESSION_ID,
        agentId: AGENT_ID,
        input: { command: 'pnpm test' },
        runId: RUN_ID,
      });
    }
    expect(resumed[0]?.permissionOnceAllows).toEqual([
      'name:"mock-model":execute',
      'name:"mock-model":Shell(ls)',
    ]);
    expect(resumed[0]?.content).toContain('until this turn ends');
  });
});

describe('allowAndContinue on a read tool', () => {
  const GREP_INPUT = { pattern: 'refund', path: '/work/ledger-core/apps/billing' };

  const seedGrepAsk = (): void => {
    useAppStore.setState({
      transcripts: {
        [AGENT_ID]: [
          {
            kind: 'permission_request',
            runId: RUN_ID,
            toolUseId: 'tu-grep',
            toolName: 'Grep',
            input: GREP_INPUT,
            at: ASKED_AT,
          },
        ],
      },
      agentTurnState: { [AGENT_ID]: { kind: 'blocked', runId: RUN_ID, blockedAt: ASKED_AT } },
    });
  };

  it('grants a scoped read of the searched folder and says read, not command', async () => {
    seedGrepAsk();
    await useAppStore.getState().allowAndContinue({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-grep',
      toolName: 'Grep',
      input: GREP_INPUT,
      runId: RUN_ID,
    });

    expect(resumed).toEqual([
      expect.objectContaining({
        permissionOnceAllows: ['Read(//work/ledger-core/apps/billing/**)'],
        content: expect.stringMatching(/reads in .* until this turn ends/),
      }),
    ]);
    expect(resumed[0]?.content).not.toContain('command');
  });

  it('writes the audit row with the input that was asked', async () => {
    seedGrepAsk();
    await useAppStore.getState().allowAndContinue({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      toolUseId: 'tu-grep',
      toolName: 'Grep',
      input: GREP_INPUT,
      runId: RUN_ID,
    });

    expect(storySpies.invokePermissionAuditInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        toolUseId: 'tu-grep',
        toolName: 'Grep',
        inputJson: JSON.stringify(GREP_INPUT),
        requestedAt: ASKED_AT,
        decision: 'allow',
        decidedBy: 'user',
      }),
    );
  });
});
