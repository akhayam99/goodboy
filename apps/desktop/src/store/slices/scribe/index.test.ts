// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type MountId, type SessionId } from '@goodboy/types';

vi.mock('../../../features/session/taskModelAgentSpawnConfig', () => ({
  taskModelAgentSpawnConfig: () => ({
    hint: '',
    provider: 'anthropic',
    model: 'sonnet-5',
    effort: 'medium',
  }),
}));

const liveRuns = vi.hoisted((): { ids: Array<string> } => ({ ids: [] }));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (command: string) => {
    if (command === 'proc_cancel') {
      return true;
    }
    return command === 'turn_list_live' ? liveRuns.ids : null;
  }),
}));

import { CancelledError } from '../../../shared/lib/processCancel/CancelledError';
import { stopCancellable } from '../../../shared/lib/processCancel/stopCancellable';
import { createScribeSlice } from './index';
import { scribeInitialState } from './state';
import { isUntouchedScribeBody, referenceLinesOf, signScribeBody } from './scribeSignature';
import { scribeKickoff } from './scribeKickoff';
import type { GetFn, SetFn } from './types';

const SESSION_ID = 'session-ledger' as SessionId;
const MOUNT_ID = 'mount-ledger' as MountId;
const AGENT_ID = 'agent-scribe' as AgentId;

const CREATED_URL = 'https://github.com/harborline/ledger-core/pull/418';

const harness = ({
  prBody,
  hasPr = true,
}: {
  readonly prBody: string;
  readonly hasPr?: boolean;
}) => {
  let state: Record<string, unknown> = {
    ...scribeInitialState,
    agentTurnState: {},
    sessions: [
      {
        id: SESSION_ID,
        workspaceId: 'workspace-harborline',
        goal: 'Make ledger postings idempotent',
        providerPreference: { defaultProvider: 'anthropic' },
      },
    ],
    projects: [{ id: 'project-ledger', name: 'ledger-core', baseBranch: 'main' }],
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          mountId: MOUNT_ID,
          sessionId: SESSION_ID,
          projectId: 'project-ledger',
          mountName: 'ledger-core',
          worktreePath: '/w/ledger',
          branch: 'fix/ledger-postings',
          baseBranch: 'main',
          isAttached: true,
          diskState: 'present',
          revision: 1,
        },
      ],
    },
    sessionSlots: { [SESSION_ID]: [{ key: 'decisions', value: 'Key the batch by event id' }] },
    sessionExternalTasks: {},
    workspaceOverrides: {},
    providerLimits: {},
    sessionSlotsLoad: {},
    ensureSessionSlots: vi.fn(async () => []),
    mountGithub: {
      [MOUNT_ID]: {
        pr: hasPr
          ? { number: 418, state: 'open', title: 'Old title', url: CREATED_URL, body: prBody }
          : null,
      },
    },
    createPrForSession: vi.fn(async () => ({ number: 418, url: CREATED_URL })),
    spawnAgent: vi.fn(async () => AGENT_ID),
    sendTurn: vi.fn(async () => ({ blockedOverBudget: false })),
    editPr: vi.fn(async () => undefined),
  };
  const set = ((patch: unknown) => {
    const next =
      typeof patch === 'function'
        ? (patch as (s: Record<string, unknown>) => object)(state)
        : patch;
    state = { ...state, ...(next as object) };
  }) as unknown as SetFn;
  const get = (() => state) as unknown as GetFn;
  const slice = createScribeSlice({ set, get });
  state = { ...state, ...slice };
  const patch = (next: Record<string, unknown>): void => {
    state = { ...state, ...next };
  };
  return { slice, patch, read: () => state as unknown as ReturnType<GetFn> };
};

const PR_KEY = 'pr:mount-ledger';
const PROPOSAL = '<<pr-title>>Guard postings<</pr-title>>\n<<pr-body>>Body<</pr-body>>';

const askedForPr = async ({
  hasPr,
  prBody = '',
  isDraft = true,
  base = null,
}: {
  readonly hasPr: boolean;
  readonly prBody?: string;
  readonly isDraft?: boolean;
  readonly base?: string | null;
}) => {
  const built = harness({ prBody, hasPr });
  await built.slice.requestScribe({
    sessionId: SESSION_ID,
    mountId: MOUNT_ID,
    task: { kind: 'pr', closedPrNumber: null, references: [], isDraft, base },
  });
  return built;
};

describe('scribe signature', () => {
  it('recognises a body Goodboy wrote and one a person edited', () => {
    const signed = signScribeBody({ body: 'Retried batches no longer post twice.\n\nCloses #41' });

    expect(isUntouchedScribeBody({ body: signed })).toBe(true);
    expect(isUntouchedScribeBody({ body: signed.replace('twice', 'again') })).toBe(false);
    expect(isUntouchedScribeBody({ body: 'Written by hand' })).toBe(false);
    expect(referenceLinesOf({ body: signed })).toEqual(['Closes #41']);
  });
});

describe('scribe slice', () => {
  it('starts the hidden scribe on the branch mount and never with a generalist name', async () => {
    const { slice, read } = harness({ prBody: '' });

    await slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: true, base: null },
    });

    expect(read().spawnAgent).toHaveBeenCalledWith(
      SESSION_ID,
      expect.objectContaining({ name: 'Scribe', kindOverride: 'scribe', mountId: MOUNT_ID }),
    );
    expect(read().scribeAgents[AGENT_ID]).toBe('pr:mount-ledger');
    expect(read().scribeWork['pr:mount-ledger']?.status).toBe('writing');
    expect(read().sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({ content: expect.stringContaining('Key the batch by event id') }),
    );
  });

  it('tells the writer of a pull request no private Slack room', async () => {
    const { slice, read, patch } = harness({ prBody: '' });
    patch({
      sessionExternalTasks: {
        [SESSION_ID]: [
          { provider: 'slack', identifier: 'Ada Moretti', title: 'Slack messages' },
          { provider: 'linear', identifier: 'HBL-412', title: 'Duplicate credit' },
        ],
      },
    });

    await slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: true, base: null },
    });

    const [sent] = vi.mocked(read().sendTurn).mock.calls[0] ?? [];
    expect(sent?.content).toContain('HBL-412 Duplicate credit');
    expect(sent?.content).not.toContain('Ada Moretti');
  });

  it('opens the draft with the text Scribe wrote once it answers', async () => {
    const { slice, read } = await askedForPr({ hasPr: false });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(read().createPrForSession).toHaveBeenCalledExactlyOnceWith({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      title: 'Guard postings',
      body: 'Body',
      draft: true,
      isScribeBody: true,
      cancelKey: PR_KEY,
    });
    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'created',
      error: null,
      output: { prTitle: 'Guard postings', prBody: 'Body' },
      pullRequest: { number: 418, url: CREATED_URL },
    });
  });

  it('goes back to ready with the text kept when the create is stopped and no pull request exists', async () => {
    const { slice, read, patch } = await askedForPr({ hasPr: false });
    const refreshSessionPr = vi.fn(async () => undefined);
    patch({
      refreshSessionPr,
      createPrForSession: vi.fn(async () => {
        throw new CancelledError();
      }),
    });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(refreshSessionPr).toHaveBeenCalledExactlyOnceWith(SESSION_ID, {
      mountId: MOUNT_ID,
      force: true,
      silent: true,
    });
    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'ready',
      error: null,
      output: { prTitle: 'Guard postings', prBody: 'Body' },
      pullRequest: null,
    });
  });

  it('reads the real state after a stop: a pull request that got created anyway is kept', async () => {
    const { slice, read, patch } = await askedForPr({ hasPr: false });
    patch({
      refreshSessionPr: vi.fn(async () => {
        patch({
          mountGithub: {
            [MOUNT_ID]: {
              pr: {
                number: 418,
                state: 'open',
                title: 'Guard postings',
                url: CREATED_URL,
                body: '',
              },
            },
          },
        });
      }),
      createPrForSession: vi.fn(async () => {
        throw new CancelledError();
      }),
    });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'created',
      error: null,
      pullRequest: { number: 418, url: CREATED_URL },
    });
  });

  it('keeps the card on Open pull request, not Retry, when the check after a stop fails', async () => {
    const { slice, read, patch } = await askedForPr({ hasPr: false });
    const reportError = vi.fn(async () => undefined);
    patch({
      reportError,
      refreshSessionPr: vi.fn(async () => {
        throw new Error('offline');
      }),
      createPrForSession: vi.fn(async () => {
        throw new CancelledError();
      }),
    });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        title: "Couldn't check whether the pull request opened.",
        severity: 'warning',
        sessionId: SESSION_ID,
      }),
    );
    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'ready',
      error: null,
      output: { prTitle: 'Guard postings', prBody: 'Body' },
      pullRequest: null,
    });
  });

  it('lets a stop reach the process while the create runs and forgets it afterwards', async () => {
    const { slice, read, patch } = await askedForPr({ hasPr: false });
    const stopped = { value: false };
    patch({
      refreshSessionPr: vi.fn(async () => undefined),
      createPrForSession: vi.fn(async ({ cancelKey }: { readonly cancelKey: string }) => {
        stopped.value = await stopCancellable({ key: cancelKey });
        throw new CancelledError();
      }),
    });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(stopped.value).toBe(true);
    expect(read().scribeWork[PR_KEY]).toMatchObject({ status: 'ready' });
    expect(await stopCancellable({ key: PR_KEY })).toBe(false);
  });

  it('stops at the text for a form that only asks Scribe to write', async () => {
    const built = harness({ prBody: '', hasPr: false });
    await built.slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: {
        kind: 'pr',
        closedPrNumber: null,
        references: [],
        isDraft: false,
        base: null,
        isTextOnly: true,
      },
    });

    await built.slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(built.read().createPrForSession).not.toHaveBeenCalled();
    expect(built.read().scribeWork[PR_KEY]).toMatchObject({
      status: 'ready',
      error: null,
      output: { prTitle: 'Guard postings', prBody: 'Body' },
      pullRequest: null,
    });
  });

  it('drops the job and the agent link when the person stops the writing', async () => {
    const built = harness({ prBody: '', hasPr: false });
    await built.slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: {
        kind: 'pr',
        closedPrNumber: null,
        references: [],
        isDraft: false,
        base: null,
        isTextOnly: true,
      },
    });

    await built.slice.stopScribe({ key: PR_KEY });

    expect(built.read().scribeWork[PR_KEY]).toBeUndefined();
    expect(built.read().scribeAgents[AGENT_ID]).toBeUndefined();
    await built.slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });
    expect(built.read().scribeWork[PR_KEY]).toBeUndefined();
    expect(built.read().createPrForSession).not.toHaveBeenCalled();
  });

  it('sends nothing and links no agent when the person stops while the agent is still starting', async () => {
    const built = harness({ prBody: '', hasPr: false });
    let release: (agentId: AgentId) => void = () => undefined;
    vi.mocked(built.read().spawnAgent).mockImplementationOnce(
      () =>
        new Promise<AgentId>((resolve) => {
          release = resolve;
        }),
    );
    const requesting = built.slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: false, base: null },
    });

    await built.slice.stopScribe({ key: PR_KEY });
    expect(built.read().scribeWork[PR_KEY]).toBeUndefined();
    release(AGENT_ID);
    await requesting;

    expect(built.read().sendTurn).not.toHaveBeenCalled();
    expect(built.read().scribeAgents[AGENT_ID]).toBeUndefined();
    expect(built.read().scribeWork[PR_KEY]).toBeUndefined();
  });

  it('leaves one Scribe agent when the person stops, then asks again, before the first agent starts', async () => {
    const SECOND_AGENT_ID = brandId<AgentId>({ value: 'agent-scribe-2' });
    const built = harness({ prBody: '', hasPr: false });
    let release: (agentId: AgentId) => void = () => undefined;
    vi.mocked(built.read().spawnAgent)
      .mockImplementationOnce(
        () =>
          new Promise<AgentId>((resolve) => {
            release = resolve;
          }),
      )
      .mockResolvedValueOnce(SECOND_AGENT_ID);
    const task = {
      kind: 'pr',
      closedPrNumber: null,
      references: [],
      isDraft: false,
      base: null,
    } as const;
    const first = built.slice.requestScribe({ sessionId: SESSION_ID, mountId: MOUNT_ID, task });

    await built.slice.stopScribe({ key: PR_KEY });
    await built.slice.requestScribe({ sessionId: SESSION_ID, mountId: MOUNT_ID, task });
    release(AGENT_ID);
    await first;

    expect(built.read().sendTurn).toHaveBeenCalledTimes(1);
    expect(built.read().sendTurn).toHaveBeenCalledWith(
      expect.objectContaining({ agentId: SECOND_AGENT_ID }),
    );
    expect(built.read().scribeAgents[AGENT_ID]).toBeUndefined();
    expect(built.read().scribeAgents[SECOND_AGENT_ID]).toBe(PR_KEY);
    expect(built.read().scribeWork[PR_KEY]).toMatchObject({
      status: 'writing',
      agentId: SECOND_AGENT_ID,
    });
  });

  it('keeps a newer request writing when a stopped one fails to start its agent', async () => {
    const SECOND_AGENT_ID = brandId<AgentId>({ value: 'agent-scribe-2' });
    const built = harness({ prBody: '', hasPr: false });
    let reject: (error: Error) => void = () => undefined;
    vi.mocked(built.read().spawnAgent)
      .mockImplementationOnce(
        () =>
          new Promise<AgentId>((_resolve, fail) => {
            reject = fail;
          }),
      )
      .mockResolvedValueOnce(SECOND_AGENT_ID);
    const task = {
      kind: 'pr',
      closedPrNumber: null,
      references: [],
      isDraft: false,
      base: null,
    } as const;
    const first = built.slice.requestScribe({ sessionId: SESSION_ID, mountId: MOUNT_ID, task });

    await built.slice.stopScribe({ key: PR_KEY });
    await built.slice.requestScribe({ sessionId: SESSION_ID, mountId: MOUNT_ID, task });
    reject(new Error('The provider refused.'));

    await expect(first).resolves.toBe(PR_KEY);
    expect(built.read().scribeWork[PR_KEY]).toMatchObject({
      status: 'writing',
      error: null,
      agentId: SECOND_AGENT_ID,
    });
  });

  it('keeps a newer request writing when a stopped one fails to send its first turn', async () => {
    const SECOND_AGENT_ID = brandId<AgentId>({ value: 'agent-scribe-2' });
    const built = harness({ prBody: '', hasPr: false });
    let reject: (error: Error) => void = () => undefined;
    vi.mocked(built.read().spawnAgent)
      .mockResolvedValueOnce(AGENT_ID)
      .mockResolvedValueOnce(SECOND_AGENT_ID);
    vi.mocked(built.read().sendTurn).mockImplementationOnce(
      () =>
        new Promise((_resolve, fail) => {
          reject = fail;
        }),
    );
    const task = {
      kind: 'pr',
      closedPrNumber: null,
      references: [],
      isDraft: false,
      base: null,
    } as const;
    await built.slice.requestScribe({ sessionId: SESSION_ID, mountId: MOUNT_ID, task });

    await built.slice.stopScribe({ key: PR_KEY });
    await built.slice.requestScribe({ sessionId: SESSION_ID, mountId: MOUNT_ID, task });
    reject(new Error('The provider refused.'));
    await Promise.resolve();
    await Promise.resolve();

    expect(built.read().scribeWork[PR_KEY]).toMatchObject({
      status: 'writing',
      error: null,
      agentId: SECOND_AGENT_ID,
    });
  });

  it('keeps the job as failed with the reason when the first turn cannot be sent', async () => {
    const built = harness({ prBody: '', hasPr: false });
    vi.mocked(built.read().sendTurn).mockRejectedValueOnce(new Error('The provider refused.'));

    await built.slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: { kind: 'pr', closedPrNumber: null, references: [], isDraft: false, base: null },
    });
    await vi.waitFor(() => {
      expect(built.read().scribeWork[PR_KEY]).toMatchObject({
        status: 'failed',
        error: 'The provider refused.',
      });
    });
  });

  it('keeps the job with a note when the agent cannot be confirmed stopped, then clears it on a retry', async () => {
    const built = harness({ prBody: '', hasPr: false });
    await built.slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: {
        kind: 'pr',
        closedPrNumber: null,
        references: [],
        isDraft: false,
        base: null,
        isTextOnly: true,
      },
    });
    built.patch({ agentTurnState: { [AGENT_ID]: { kind: 'running', runId: 'run-scribe' } } });
    liveRuns.ids = ['run-scribe'];
    vi.useFakeTimers();

    const stopping = built.slice.stopScribe({ key: PR_KEY });
    await vi.advanceTimersByTimeAsync(5000);
    await stopping;
    vi.useRealTimers();

    expect(built.read().scribeWork[PR_KEY]).toMatchObject({
      status: 'writing',
      agentId: AGENT_ID,
      error: "Couldn't stop the writing. Stop it again.",
    });
    expect(built.read().scribeAgents[AGENT_ID]).toBe(PR_KEY);

    liveRuns.ids = [];
    await built.slice.stopScribe({ key: PR_KEY });

    expect(built.read().scribeWork[PR_KEY]).toBeUndefined();
    expect(built.read().scribeAgents[AGENT_ID]).toBeUndefined();
  });

  it('forgets a ready job when the person discards the text, and leaves one that is opening', async () => {
    const built = harness({ prBody: '', hasPr: false });
    await built.slice.requestScribe({
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      task: {
        kind: 'pr',
        closedPrNumber: null,
        references: [],
        isDraft: false,
        base: null,
        isTextOnly: true,
      },
    });
    await built.slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    await built.slice.stopScribe({ key: PR_KEY });

    expect(built.read().scribeWork[PR_KEY]).toBeUndefined();
  });

  it('never drops a job that already opened the pull request', async () => {
    const built = await askedForPr({ hasPr: false });
    await built.slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });
    expect(built.read().scribeWork[PR_KEY]).toMatchObject({ status: 'created' });

    await built.slice.stopScribe({ key: PR_KEY });

    expect(built.read().scribeWork[PR_KEY]).toMatchObject({ status: 'created' });
  });

  it('opens it ready for review when the person did not ask for a draft', async () => {
    const { slice, read } = await askedForPr({ hasPr: false, isDraft: false, base: 'release' });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(read().createPrForSession).toHaveBeenCalledWith(
      expect.objectContaining({ draft: false, base: 'release' }),
    );
  });

  it('keeps the proposal and the reason when opening fails, and opens it on Retry', async () => {
    const { slice, read } = await askedForPr({ hasPr: false });
    vi.mocked(read().createPrForSession).mockRejectedValueOnce(
      new Error("Couldn't push fix/ledger-postings: remote: Permission denied"),
    );

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'failed',
      error: "Couldn't push fix/ledger-postings: remote: Permission denied",
      output: { prTitle: 'Guard postings', prBody: 'Body' },
      pullRequest: null,
    });

    await slice.openScribePullRequest({ key: PR_KEY });

    expect(read().createPrForSession).toHaveBeenCalledTimes(2);
    expect(read().scribeWork[PR_KEY]).toMatchObject({ status: 'created', error: null });
  });

  it('fails with a reason, never silently, when Scribe wrote no text', async () => {
    const { slice, read } = await askedForPr({ hasPr: false });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: 'I looked at the diff.',
      hasFailed: false,
    });

    expect(read().createPrForSession).not.toHaveBeenCalled();
    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'failed',
      error: 'Scribe wrote no text.',
    });
  });

  it('does not open a second request when the branch already has one', async () => {
    const { slice, read } = await askedForPr({ hasPr: true, prBody: 'Written by hand' });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(read().createPrForSession).not.toHaveBeenCalled();
    expect(read().editPr).not.toHaveBeenCalled();
    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'created',
      pullRequest: { number: 418, url: CREATED_URL },
    });
  });

  it('keeps answering to the Scribe agent after its first turn so a follow-up is still its turn', async () => {
    const { slice, read } = await askedForPr({ hasPr: false });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    expect(read().scribeAgents[AGENT_ID]).toBe(PR_KEY);
  });

  it('leaves the proposal alone when a follow-up turn brings no new text', async () => {
    const { slice, read } = await askedForPr({ hasPr: false });
    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: 'No, I only write the text. The engine opens the draft.',
      hasFailed: false,
    });

    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'created',
      output: { prTitle: 'Guard postings', prBody: 'Body' },
    });
    expect(read().createPrForSession).toHaveBeenCalledTimes(1);
  });

  it('updates only what a follow-up changes and opens it after a failed first try', async () => {
    const { slice, read } = await askedForPr({ hasPr: false });
    vi.mocked(read().createPrForSession).mockRejectedValueOnce(new Error('gh is not installed'));
    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: '<<pr-body>>Shorter body<</pr-body>>',
      hasFailed: false,
    });

    expect(read().createPrForSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Guard postings', body: 'Shorter body' }),
    );
    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'created',
      output: { prTitle: 'Guard postings', prBody: 'Shorter body' },
    });
  });

  it('puts a changed follow-up on the request while it is still the text Goodboy wrote', async () => {
    const signed = signScribeBody({ body: 'Body\n\nCloses #41' });
    const { slice, read } = await askedForPr({ hasPr: true, prBody: signed });
    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: '<<pr-title>>Guard every posting<</pr-title>>',
      hasFailed: false,
    });

    expect(read().editPr).toHaveBeenCalledWith(SESSION_ID, 418, {
      title: 'Guard every posting',
      body: signScribeBody({ body: 'Body\n\nCloses #41' }),
      mountId: MOUNT_ID,
    });
    expect(read().scribeWork[PR_KEY]).toMatchObject({ status: 'created' });
  });

  it('shows why a follow-up could not reach the request and keeps the request linked', async () => {
    const signed = signScribeBody({ body: 'Body' });
    const { slice, read } = await askedForPr({ hasPr: true, prBody: signed });
    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: PROPOSAL,
      hasFailed: false,
    });
    vi.mocked(read().editPr).mockRejectedValueOnce(new Error('HTTP 502 from github'));

    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: '<<pr-title>>Guard every posting<</pr-title>>',
      hasFailed: false,
    });

    expect(read().scribeWork[PR_KEY]).toMatchObject({
      status: 'failed',
      error: 'HTTP 502 from github',
      pullRequest: { number: 418, url: CREATED_URL },
    });
  });

  it('rewrites the pull request body only while it is still the one Goodboy wrote', async () => {
    const signed = signScribeBody({ body: 'Old body\n\nCloses #41' });
    const { slice, read } = harness({ prBody: signed });

    await expect(
      slice.refreshPrDescription({ sessionId: SESSION_ID, mountId: MOUNT_ID }),
    ).resolves.toBe(true);
    await slice.settleScribe({
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      assistantText: '<<pr-body>>New body<</pr-body>>',
      hasFailed: false,
    });

    expect(read().editPr).toHaveBeenCalledWith(SESSION_ID, 418, {
      body: signScribeBody({ body: 'New body\n\nCloses #41' }),
      mountId: MOUNT_ID,
    });
  });

  it('leaves a body a person edited alone', async () => {
    const { slice, read } = harness({ prBody: 'Written by hand' });

    await expect(
      slice.refreshPrDescription({ sessionId: SESSION_ID, mountId: MOUNT_ID }),
    ).resolves.toBe(false);
    expect(read().spawnAgent).not.toHaveBeenCalled();
  });
});

describe('scribeKickoff', () => {
  it('asks for one combined message when commits are squashed', () => {
    const text = scribeKickoff({
      task: {
        kind: 'commit-message',
        verb: 'squash',
        commits: [
          { sha: '3a1f9c2', subject: 'Guard the settlement batch' },
          { sha: '5b3e91f', subject: 'Add retry test' },
        ],
      },
      branch: 'fix/ledger-postings',
      baseBranch: 'main',
      goal: 'Make ledger postings idempotent',
      isGoalOutside: false,
      decisions: '',
      summary: '',
      issues: [],
    });

    expect(text).toContain('These commits become one');
    expect(text).toContain('for="3a1f9c2"');
  });
});
