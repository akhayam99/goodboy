// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearActionLedger } from './actionLedger';
import { RATE_WINDOWS, clearRateSlots } from './actionLimits';
import { expectedActionIdOf } from './actionIds';
import {
  AGENT,
  DRAFT,
  DRAFT_ID,
  DRAFT_VERSION,
  LEAD,
  PERMISSION_HASH,
  PLAN,
  QUESTION_ID,
  QUESTION_VERSION,
  RUN,
  SESSION,
  TOOL_USE,
  WORKSPACE,
  buildTestStore,
  type TestStore,
} from './testing/decideTestKit';
import { registerTreeStopPort } from '../../auto/treeStopPort';
import type { DecideKind } from './decideAction';
import { executeDecideAction } from './executeDecideAction';
import { clearLimitUndos } from './limitUndos';
import { clearSendSequences } from './sendSequence';
import { parseDecideAction } from './parseDecideAction';
import { permissionHashOf } from './versions';

type Fields = Readonly<Record<string, unknown>>;

type Case = {
  readonly kind: DecideKind;
  readonly fields: Fields;
  readonly stale: Fields;
  readonly state?: Record<string, unknown>;
  readonly called: (kit: TestStore) => ReturnType<typeof vi.fn>;
};

const PAUSED_RUN = {
  sessions: [
    {
      id: SESSION,
      workspaceId: WORKSPACE,
      workflowRuns: [{ id: RUN, workflowId: 'wf-1', orchestrationStop: { kind: 'operator' } }],
    },
  ],
};

const STOPPED_AGENT = {
  agentTurnState: {},
  sessionPhaseRuns: { [SESSION]: [{ id: AGENT, status: 'stopped', workflowRunId: RUN }] },
};

const RUNNING_TREE = {
  agentTurnState: {
    [AGENT]: { kind: 'running', runId: 'provider-run-1' },
    [LEAD]: { kind: 'running', runId: 'provider-run-2' },
  },
};

const LEDGER = {
  mountId: 'mount-ledger-core',
  mountName: 'ledger-core',
  branch: 'hl/replay-november',
  worktreePath: '/work/harborline/ledger-core',
  parallelIndex: 0,
};

const CASES: ReadonlyArray<Case> = [
  {
    kind: 'answerQuestion',
    fields: { questionId: QUESTION_ID, seenVersion: QUESTION_VERSION, text: 'EUR' },
    stale: { seenVersion: 'old' },
    called: (kit) => kit.actions.answerOpenQuestions,
  },
  {
    kind: 'approvePlan',
    fields: { planId: PLAN, seenPlanVersion: 3 },
    stale: { seenPlanVersion: 2 },
    called: (kit) => kit.approvePlan,
  },
  {
    kind: 'requestPlanChanges',
    fields: { planId: PLAN, seenPlanVersion: 3, text: 'Split the migration' },
    stale: { seenPlanVersion: 2 },
    called: (kit) => kit.actions.sendTurn,
  },
  {
    kind: 'answerPermission',
    fields: {
      agentId: AGENT,
      requestId: TOOL_USE,
      seenInputHash: PERMISSION_HASH,
      verdict: 'allow',
    },
    stale: { seenInputHash: 'old' },
    called: (kit) => kit.actions.allowAndContinue,
  },
  {
    kind: 'raiseLimit',
    fields: { runId: RUN, seenLimit: 10, offeredAmount: 15 },
    stale: { seenLimit: 5 },
    called: (kit) => kit.actions.setSessionBudget,
  },
  {
    kind: 'stopRun',
    fields: { runId: RUN, seenState: 'running' },
    stale: { seenState: 'paused' },
    called: (kit) => kit.actions.stopWorkflowRunNow,
  },
  {
    kind: 'continueRun',
    fields: { runId: RUN, seenState: 'paused' },
    stale: { seenState: 'running' },
    state: PAUSED_RUN,
    called: (kit) => kit.actions.continueWorkflowRun,
  },
  {
    kind: 'stopAgent',
    fields: { agentId: AGENT, seenState: 'waiting' },
    stale: { seenState: 'running' },
    called: (kit) => kit.actions.cancelTurnConfirmed,
  },
  {
    kind: 'continueAgent',
    fields: { agentId: AGENT, seenState: 'stopped' },
    stale: { seenState: 'failed' },
    state: STOPPED_AGENT,
    called: (kit) => kit.actions.continueStoppedAgent,
  },
  {
    kind: 'stopAgentTree',
    fields: { agentId: LEAD, seenState: 'running' },
    stale: { seenState: 'waiting' },
    state: RUNNING_TREE,
    called: () => treeStop,
  },
  {
    kind: 'sendToAgent',
    fields: { agentId: AGENT, seenVersion: '0', text: 'Use the retry window' },
    stale: { seenVersion: '9' },
    called: (kit) => kit.actions.sendTurn,
  },
  {
    kind: 'answerSlackReply',
    fields: { verdict: 'send', draftId: DRAFT_ID, seenVersion: DRAFT_VERSION, text: DRAFT.body },
    stale: { seenVersion: 'old' },
    called: (kit) => kit.actions.decideSessionSlackDraft,
  },
];

type RunParams = {
  readonly kit: TestStore;
  readonly kase: Case;
  readonly overrides?: Fields;
  readonly actionId?: string;
  readonly phoneId?: string | null;
  readonly now?: number;
};

const run = ({ kit, kase, overrides = {}, actionId, phoneId = 'phone-1', now }: RunParams) => {
  const action = parseDecideAction({
    raw: {
      kind: kase.kind,
      actionId: 'placeholder',
      workspaceId: WORKSPACE,
      sessionId: SESSION,
      ...kase.fields,
      ...overrides,
    },
  });
  if (action === null) {
    throw new Error(`test action ${kase.kind} did not parse`);
  }
  return executeDecideAction({
    action: { ...action, actionId: actionId ?? expectedActionIdOf({ action }) },
    phoneId,
    getStore: () => kit.store,
    ports: kit.ports,
    ...(now === undefined ? {} : { now }),
  });
};

const treeStop = vi.fn(async () => 'stopped' as const);

beforeEach(() => {
  treeStop.mockClear();
  registerTreeStopPort({ port: treeStop });
  clearActionLedger();
  clearRateSlots();
  clearLimitUndos();
  clearSendSequences();
});

describe.each(CASES)('$kind', (kase) => {
  it('stops the request that follows the rate limit', async () => {
    const kit = buildTestStore({ state: kase.state ?? {} });
    const { max } = RATE_WINDOWS[kase.kind];
    for (let index = 0; index < max; index += 1) {
      clearActionLedger();
      await run({ kit, kase, now: 1000 });
    }
    clearActionLedger();
    const outcome = await run({ kit, kase, now: 1000 });
    expect(outcome.refusal?.code).toBe('rate-limited');
  });

  it('refuses an id the Mac never minted', async () => {
    const kit = buildTestStore({ state: kase.state ?? {} });
    const outcome = await run({ kit, kase, actionId: 'made-up-by-the-phone' });
    expect(outcome.refusal?.code).toBe('unknown-target');
    expect(kase.called(kit)).not.toHaveBeenCalled();
  });
});

const keeping = vi.hoisted(() => ({
  ask: vi.fn<(params: unknown) => Promise<{ isKept: boolean; isSaved: boolean }>>(),
}));

vi.mock('../../worktree/worktreeChangeFacts', () => ({ worktreeChangeFacts: keeping.ask }));

const tagging = vi.hoisted(() => ({
  note: vi.fn<(params: { phoneId: string; ruleId: string }) => Promise<boolean>>(),
  drop: vi.fn<(params: { id: string }) => Promise<void>>(),
}));

vi.mock('../bridge', () => ({ bridgeNotePhoneRule: tagging.note }));
vi.mock('../../permissions/permissions', () => ({ invokePermissionRuleDelete: tagging.drop }));

describe('stopAgent on a Lead', () => {
  it('stops the whole run, never only the turn of the Lead', async () => {
    const kit = buildTestStore({ state: RUNNING_TREE });

    const outcome = await run({
      kit,
      kase: {
        kind: 'stopAgent',
        fields: { agentId: LEAD, seenState: 'running' },
        stale: { seenState: 'waiting' },
        called: () => treeStop,
      },
    });

    expect(outcome.result).toBe('done');
    expect(treeStop).toHaveBeenCalledOnce();
    expect(kit.actions.cancelTurnConfirmed).not.toHaveBeenCalled();
  });
});

describe('answerPermission with allowAlways', () => {
  beforeEach(() => {
    tagging.note.mockReset().mockResolvedValue(true);
    tagging.drop.mockReset().mockResolvedValue(undefined);
  });

  it('tags the rule with the phone that made it', async () => {
    const kit = buildTestStore();
    kit.actions.allowWithRule.mockResolvedValue('rule-9');

    await run({ kit, kase: ALWAYS });

    expect(tagging.note).toHaveBeenCalledWith({ phoneId: 'phone-1', ruleId: 'rule-9' });
    expect(tagging.drop).not.toHaveBeenCalled();
  });

  it('removes a rule it could not tag, so no rule outlives its phone', async () => {
    const kit = buildTestStore();
    kit.actions.allowWithRule.mockResolvedValue('rule-9');
    tagging.note.mockResolvedValue(false);

    const outcome = await run({ kit, kase: ALWAYS });

    expect(outcome.result).toBe('done');
    expect(tagging.drop).toHaveBeenCalledWith({ id: 'rule-9' });
  });

  const ALWAYS: Case = {
    kind: 'answerPermission',
    fields: {
      agentId: AGENT,
      requestId: TOOL_USE,
      seenInputHash: PERMISSION_HASH,
      verdict: 'allowAlways',
    },
    stale: { seenInputHash: 'old' },
    called: (kit) => kit.actions.allowWithRule,
  };

  it('takes the Always allow path of the Mac for this workspace and reports done', async () => {
    const kit = buildTestStore();
    const outcome = await run({ kit, kase: ALWAYS });
    expect(outcome.result).toBe('done');
    expect(kit.actions.allowWithRule).toHaveBeenCalledTimes(1);
    expect(kit.actions.allowWithRule).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'workspace', toolUseId: TOOL_USE, toolName: 'Bash' }),
    );
    expect(kit.actions.allowAndContinue).not.toHaveBeenCalled();
  });

  it('refuses to always allow a shell that can run anything, and says so', async () => {
    const input = { command: 'bash -c ls' };
    const ask = {
      kind: 'permission_request',
      runId: 'provider-run-1',
      toolUseId: TOOL_USE,
      toolName: 'Bash',
      input,
      at: '2026-11-06T10:00:00.000Z',
    };
    const kit = buildTestStore({ state: { transcripts: { [AGENT]: [ask] } } });
    const outcome = await run({
      kit,
      kase: ALWAYS,
      overrides: { seenInputHash: permissionHashOf({ toolName: 'Bash', input }) },
    });
    expect(outcome.refusal?.code).toBe('not-permitted');
    expect(outcome.refusal?.message).toContain("can't be always allowed");
    expect(kit.actions.allowWithRule).not.toHaveBeenCalled();
  });

  it.each([
    ['is longer than the phone draws', { command: `echo ${'x'.repeat(500)}` }],
    ['holds a path the phone shortens', { command: 'rm -rf /srv/harborline/ledger-core' }],
    ['holds a character nobody sees', { command: 'sh \u202einstall.sh' }],
  ])('refuses both ways to allow a command that %s, and still denies it', async (_name, input) => {
    const ask = {
      kind: 'permission_request',
      runId: 'provider-run-1',
      toolUseId: TOOL_USE,
      toolName: 'Bash',
      input,
      at: '2026-11-06T10:00:00.000Z',
    };
    const kit = buildTestStore({ state: { transcripts: { [AGENT]: [ask] } } });
    const seenInputHash = permissionHashOf({ toolName: 'Bash', input });
    for (const verdict of ['allow', 'allowAlways']) {
      const outcome = await run({ kit, kase: ALWAYS, overrides: { seenInputHash, verdict } });
      expect(outcome.refusal?.code).toBe('not-permitted');
      expect(outcome.refusal?.message).toContain('on your Mac');
    }
    expect(kit.actions.allowAndContinue).not.toHaveBeenCalled();
    expect(kit.actions.allowWithRule).not.toHaveBeenCalled();
    const denied = await run({ kit, kase: ALWAYS, overrides: { seenInputHash, verdict: 'deny' } });
    expect(denied.result).toBe('done');
  });

  it('allows a change by its path only when Changes can give the old text back, and always denies it', async () => {
    const input = {
      file_path: `${LEDGER.worktreePath}/src/refund.ts`,
      old_string: '1',
      new_string: '2',
    };
    const ask = {
      kind: 'permission_request',
      runId: 'provider-run-1',
      toolUseId: TOOL_USE,
      toolName: 'Edit',
      input,
      at: '2026-11-06T10:00:00.000Z',
    };
    const state = {
      transcripts: { [AGENT]: [ask] },
      sessionProjectMounts: { [SESSION]: [LEDGER] },
    };
    const seenInputHash = permissionHashOf({
      toolName: 'Edit',
      input,
      folder: LEDGER.worktreePath,
    });
    const answer = ({ verdict }: { readonly verdict: string }) => {
      clearActionLedger();
      const kit = buildTestStore({ state });
      return run({ kit, kase: ALWAYS, overrides: { seenInputHash, verdict } });
    };
    keeping.ask.mockResolvedValue({ isKept: true, isSaved: true });
    expect((await answer({ verdict: 'allow' })).result).toBe('done');
    expect(keeping.ask).toHaveBeenCalledWith({
      worktreePath: LEDGER.worktreePath,
      path: input.file_path,
      isReplaced: false,
    });
    keeping.ask.mockResolvedValue({ isKept: true, isSaved: false });
    expect((await answer({ verdict: 'allow' })).refusal?.message).toContain('on your Mac');
    keeping.ask.mockResolvedValue({ isKept: false, isSaved: true });
    expect((await answer({ verdict: 'allow' })).refusal?.message).toContain('on your Mac');
    expect((await answer({ verdict: 'deny' })).result).toBe('done');
  });

  it('refuses a yes for one call once it would last until the turn ends', async () => {
    const input = { amount: 10 };
    const toolName = 'mcp__payments__refund';
    const ask = {
      kind: 'permission_request',
      runId: 'provider-run-1',
      toolUseId: TOOL_USE,
      toolName,
      input,
      at: '2026-11-06T10:00:00.000Z',
    };
    const kit = buildTestStore({
      state: {
        transcripts: { [AGENT]: [ask] },
        autoTreeViews: {},
        sessions: [
          {
            id: SESSION,
            workspaceId: WORKSPACE,
            permissionMode: 'plan',
            providerPreference: { defaultProvider: 'anthropic' },
          },
        ],
      },
    });
    const overrides = { verdict: 'allow', seenInputHash: permissionHashOf({ toolName, input }) };
    expect((await run({ kit, kase: ALWAYS, overrides })).refusal?.code).toBe('version-changed');
    const limits = { isReadOnly: true, isNameOnly: false };
    const seen = { verdict: 'allow', seenInputHash: permissionHashOf({ toolName, input, limits }) };
    expect((await run({ kit, kase: ALWAYS, overrides: seen })).result).toBe('done');
  });

  it('allows a command that names its own folder, and refuses it once the folder is another', async () => {
    const input = { command: `cd ${LEDGER.worktreePath} && pnpm test` };
    const ask = {
      kind: 'permission_request',
      runId: 'provider-run-1',
      toolUseId: TOOL_USE,
      toolName: 'Bash',
      input,
      at: '2026-11-06T10:00:00.000Z',
    };
    const overrides = {
      verdict: 'allow',
      seenInputHash: permissionHashOf({
        toolName: 'Bash',
        input,
        folder: LEDGER.worktreePath,
      }),
    };
    const state = {
      transcripts: { [AGENT]: [ask] },
      sessionProjectMounts: { [SESSION]: [LEDGER] },
    };
    const kit = buildTestStore({ state });
    expect((await run({ kit, kase: ALWAYS, overrides })).result).toBe('done');
    expect(kit.actions.allowAndContinue).toHaveBeenCalledWith(expect.objectContaining({ input }));

    clearActionLedger();
    const moved = buildTestStore({
      state: {
        ...state,
        sessionProjectMounts: { [SESSION]: [{ ...LEDGER, worktreePath: '/work/acme/other' }] },
      },
    });
    const outcome = await run({ kit: moved, kase: ALWAYS, overrides });
    expect(outcome.refusal?.code).toBe('version-changed');
    expect(moved.actions.allowAndContinue).not.toHaveBeenCalled();
  });

  it('refuses a request that changed while the phone read it', async () => {
    const kit = buildTestStore();
    const outcome = await run({ kit, kase: ALWAYS, overrides: ALWAYS.stale });
    expect(outcome.refusal?.code).toBe('version-changed');
    expect(kit.actions.allowWithRule).not.toHaveBeenCalled();
  });
});
