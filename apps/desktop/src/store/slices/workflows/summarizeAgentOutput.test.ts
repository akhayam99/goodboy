// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentId, SessionId, TaskModelPreference } from '@goodboy/types';

type InvokeArgs = { readonly args?: { readonly runId?: string } };

const { invokeSpy } = vi.hoisted(() => ({
  invokeSpy: vi.fn<(command: string, args?: InvokeArgs) => unknown>(),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeSpy }));

import { SUMMARY_TIMEOUT_MS, summarizeAgentOutput as summarize } from './summarizeAgentOutput';
import type { GetFn, SetFn } from '../../slice-types';

const SESSION_ID = 'session-1' as SessionId;
const AGENT_ONE = 'agent-1' as AgentId;
const AGENT_TWO = 'agent-2' as AgentId;
const TASK_MODEL: TaskModelPreference = { providerId: 'anthropic', model: 'claude-haiku-4-5' };

const callsFor = (command: string) => invokeSpy.mock.calls.filter(([name]) => name === command);

const successEnvelope = (summary: string) => ({
  stdout: JSON.stringify({ result: summary, subtype: 'success' }),
  stderr: '',
  exitCode: 0,
});

type SummaryState = {
  stepSummaryDegraded: Record<string, boolean>;
  degradedStepOutputs: Record<string, string>;
  sessions: ReadonlyArray<never>;
  providers: ReadonlyArray<never>;
  providerCooldowns: Record<string, number>;
  helperProviderFailures: Record<string, number>;
  markProviderFailure: () => void;
};

const state: SummaryState = {
  stepSummaryDegraded: {},
  degradedStepOutputs: {},
  sessions: [],
  providers: [],
  providerCooldowns: {},
  helperProviderFailures: {},
  markProviderFailure: () => undefined,
};

const get = (() => state) as unknown as GetFn;

const summarizeAgentOutput = (params: Omit<Parameters<typeof summarize>[0], 'get' | 'sessionId'>) =>
  summarize({ get, sessionId: SESSION_ID, ...params });

const set = ((update: unknown) => {
  const patch = typeof update === 'function' ? update(state) : update;
  Object.assign(state, patch);
}) as unknown as SetFn;

const neverSettling = (command: string): Promise<unknown> =>
  command === 'summarize_session' ? new Promise(() => undefined) : Promise.resolve(null);

describe('summarizeAgentOutput', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    invokeSpy.mockReset();
    state.stepSummaryDegraded = {};
    state.degradedStepOutputs = {};
    state.providerCooldowns = {};
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('cancels the spawned child when the budget runs out', async () => {
    vi.useFakeTimers();
    invokeSpy.mockImplementation((command: string) => neverSettling(command));

    const pending = summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'raw step output',
      taskModel: TASK_MODEL,
    });

    await vi.advanceTimersByTimeAsync(SUMMARY_TIMEOUT_MS - 1);
    expect(callsFor('summarize_cancel')).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1);
    const result = await pending;

    const spawnedRunId = callsFor('summarize_session')[0]?.[1]?.args?.runId;
    expect(spawnedRunId).toBeTypeOf('string');
    expect(callsFor('summarize_cancel')).toEqual([['summarize_cancel', { runId: spawnedRunId }]]);
    expect(result).toMatchObject({
      summary: '[unsummarized step output, carried whole]\nraw step output',
      degraded: true,
    });
  });

  it('joins a concurrent request for the same agent instead of running it twice', async () => {
    let releaseSpawn: (value: unknown) => void = () => undefined;
    invokeSpy.mockImplementation((command: string) =>
      command === 'summarize_session'
        ? new Promise((resolve) => {
            releaseSpawn = resolve;
          })
        : Promise.resolve(null),
    );

    const first = summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'first output',
      taskModel: TASK_MODEL,
    });
    const second = summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'second output',
      taskModel: TASK_MODEL,
    });
    releaseSpawn(successEnvelope('one shared summary'));
    const [firstResult, secondResult] = await Promise.all([first, second]);

    expect(callsFor('summarize_session')).toHaveLength(1);
    expect(firstResult).toBe(secondResult);
    expect(secondResult.summary).toBe('one shared summary');
  });

  it('runs two different agents in parallel and completes both', async () => {
    const releases: Array<(value: unknown) => void> = [];
    invokeSpy.mockImplementation((command: string) =>
      command === 'summarize_session'
        ? new Promise((resolve) => {
            releases.push(resolve);
          })
        : Promise.resolve(null),
    );

    const first = summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'output one',
      taskModel: TASK_MODEL,
    });
    const second = summarizeAgentOutput({
      set,
      agentId: AGENT_TWO,
      output: 'output two',
      taskModel: TASK_MODEL,
    });

    expect(callsFor('summarize_session')).toHaveLength(2);
    releases[1]?.(successEnvelope('summary two'));
    releases[0]?.(successEnvelope('summary one'));

    await expect(first).resolves.toMatchObject({ summary: 'summary one', degraded: false });
    await expect(second).resolves.toMatchObject({ summary: 'summary two', degraded: false });
  });

  it('clears the guard after a successful run', async () => {
    invokeSpy.mockResolvedValue(successEnvelope('a summary'));

    await summarizeAgentOutput({ set, agentId: AGENT_ONE, output: 'one', taskModel: TASK_MODEL });
    await summarizeAgentOutput({ set, agentId: AGENT_ONE, output: 'two', taskModel: TASK_MODEL });

    expect(callsFor('summarize_session')).toHaveLength(2);
  });

  it('clears the guard after a failed run', async () => {
    invokeSpy.mockResolvedValue({ stdout: '', stderr: 'usage limit reached', exitCode: 1 });

    const failed = await summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'one',
      taskModel: TASK_MODEL,
    });
    await summarizeAgentOutput({ set, agentId: AGENT_ONE, output: 'two', taskModel: TASK_MODEL });

    expect(failed.degraded).toBe(true);
    expect(callsFor('summarize_session')).toHaveLength(2);
  });

  it('clears the guard after a timeout', async () => {
    vi.useFakeTimers();
    invokeSpy.mockImplementation((command: string) => neverSettling(command));

    const pending = summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'one',
      taskModel: TASK_MODEL,
    });
    await vi.advanceTimersByTimeAsync(SUMMARY_TIMEOUT_MS);
    await pending;
    const second = summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'two',
      taskModel: TASK_MODEL,
    });

    expect(callsFor('summarize_session')).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(SUMMARY_TIMEOUT_MS);
    await second;
  });

  it('keeps the summarized output for a retry only while the summary is degraded', async () => {
    invokeSpy.mockResolvedValueOnce({ stdout: '', stderr: 'usage limit reached', exitCode: 1 });
    await summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'degraded source',
      taskModel: TASK_MODEL,
    });
    expect(state.degradedStepOutputs[AGENT_ONE]).toBe('degraded source');

    invokeSpy.mockResolvedValueOnce(successEnvelope('a good summary'));
    await summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'degraded source',
      taskModel: TASK_MODEL,
    });
    expect(state.degradedStepOutputs).toEqual({});
  });

  it('records whether each agent summary degraded, and leaves unseen agents unknown', async () => {
    invokeSpy.mockResolvedValueOnce({ stdout: '', stderr: 'usage limit reached', exitCode: 1 });
    await summarizeAgentOutput({
      set,
      agentId: AGENT_ONE,
      output: 'raw output',
      taskModel: TASK_MODEL,
    });
    expect(state.stepSummaryDegraded[AGENT_ONE]).toBe(true);

    invokeSpy.mockResolvedValueOnce(successEnvelope('a good summary'));
    await summarizeAgentOutput({
      set,
      agentId: AGENT_TWO,
      output: 'raw output',
      taskModel: TASK_MODEL,
    });
    expect(state.stepSummaryDegraded[AGENT_TWO]).toBe(false);
    expect(state.stepSummaryDegraded['agent-never-run' as AgentId]).toBeUndefined();
  });

  it('clears the degraded record once a retry succeeds', async () => {
    invokeSpy.mockResolvedValueOnce({ stdout: '', stderr: 'usage limit reached', exitCode: 1 });
    await summarizeAgentOutput({ set, agentId: AGENT_ONE, output: 'raw', taskModel: TASK_MODEL });
    expect(state.stepSummaryDegraded[AGENT_ONE]).toBe(true);

    invokeSpy.mockResolvedValueOnce(successEnvelope('a good summary'));
    await summarizeAgentOutput({ set, agentId: AGENT_ONE, output: 'raw', taskModel: TASK_MODEL });

    expect(state.stepSummaryDegraded[AGENT_ONE]).toBe(false);
  });
});
