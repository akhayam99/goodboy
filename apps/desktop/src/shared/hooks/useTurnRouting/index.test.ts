import { act, renderHook } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Agent,
  AgentId,
  IsoDateTime,
  ProviderId,
  Session,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import { EMPTY_OVERRIDES, aSession, anAgent } from '@goodboy/types/testing';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../../store/storyHarness';
import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderDisplayInfo } from '../../../features/providers/providers';
import { useTurnRouting } from '.';

const providerInfo = ({ id }: { readonly id: ProviderId }): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: getCapabilities({ id }),
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const NOW = '2026-07-27T00:00:00.000Z' as IsoDateTime;
const SESSION_ID = 'ses-1' as SessionId;
const WORKSPACE_ID = 'ws-1' as WorkspaceId;
const AGENT_ID = 'agent-1' as AgentId;

const makeSession = (overrides: Partial<Session> = {}): Session =>
  aSession({
    id: SESSION_ID,
    workspaceId: WORKSPACE_ID,
    goal: 'g',
    state: { kind: 'idle', lastActivityAt: NOW },
    providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: true },
    permissionMode: 'default',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  });

const makeScoutRow = (overrides: Partial<Agent> = {}): Agent =>
  anAgent({
    id: AGENT_ID,
    sessionId: SESSION_ID,
    name: 'Scout',
    kind: 'scout',
    providerOverride: 'anthropic',
    modelOverride: 'claude-haiku-5-5',
    effort: 'medium',
    ...overrides,
  });

const selectScout = (overrides: Partial<Agent> = {}) => {
  useAppStore.setState({
    selectedAgentId: { [SESSION_ID]: AGENT_ID },
    sessionPhaseRuns: { [SESSION_ID]: [makeScoutRow(overrides)] },
    agentModelOverride: { [AGENT_ID]: 'claude-haiku-5-5' },
    agentProviderOverride: { [AGENT_ID]: 'anthropic' },
    agentEffortOverride: { [AGENT_ID]: 'medium' },
  });
};

const setSessionConfig = vi.fn(async () => {});
const setAgentConfig = vi.fn(async () => {});

beforeEach(() => {
  setSessionConfig.mockClear();
  setAgentConfig.mockClear();
  useAppStore.setState({
    setSessionConfig,
    setAgentConfig,
    selectedAgentId: {},
    sessionPhaseRuns: {},
    agentModelOverride: {},
    agentProviderOverride: {},
    agentEffortOverride: {},
    agentKindOverride: {},
    workspaceOverrides: {},
    phaseTemplates: {},
  });
});

describe('useTurnRouting', () => {
  it('persists a picked model on the session so spawned agents inherit it', () => {
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));

    act(() => {
      result.current.setSelectedModel('claude-opus-5');
    });

    expect(setSessionConfig).toHaveBeenCalledWith(SESSION_ID, { modelOverride: 'claude-opus-5' });
  });

  it('follows a route the agent was moved to from outside the composer', () => {
    selectScout();
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));
    expect(result.current.effectiveProvider).toBe('anthropic');

    act(() => {
      useAppStore.setState({
        sessionPhaseRuns: {
          [SESSION_ID]: [makeScoutRow({ providerOverride: 'codex', modelOverride: 'gpt-5.6-sol' })],
        },
      });
    });

    expect(result.current.effectiveProvider).toBe('codex');
    expect(setAgentConfig).not.toHaveBeenCalled();
  });

  it('pins the picked model on the selected agent and leaves the session config untouched', () => {
    useAppStore.setState({ selectedAgentId: { [SESSION_ID]: AGENT_ID } });
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));

    act(() => {
      result.current.setSelectedModel('claude-opus-5');
    });

    expect(setAgentConfig).toHaveBeenCalledWith(SESSION_ID, AGENT_ID, {
      modelOverride: 'claude-opus-5',
    });
    expect(setSessionConfig).not.toHaveBeenCalled();
  });

  it('keeps the routing override and the connected provider list referentially stable', () => {
    useAppStore.setState({
      providers: [
        { id: 'anthropic', connection: 'connected' },
        { id: 'cursor', connection: 'connected' },
      ] as never,
    });
    const session = makeSession();
    const { result, rerender } = renderHook(() => useTurnRouting({ session }));

    const firstOverride = result.current.routingOverride;
    const firstProviderIds = result.current.connectedProviderIds;
    rerender();

    expect(result.current.routingOverride).toBe(firstOverride);
    expect(result.current.connectedProviderIds).toBe(firstProviderIds);
  });

  it('writes the provider and the model of one pick in one session config', () => {
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));

    act(() => {
      result.current.onSelectRoute({
        provider: 'cursor',
        model: 'claude-opus-5-5-medium',
        effort: 'medium',
      });
    });

    expect(setSessionConfig).toHaveBeenCalledTimes(1);
    expect(setSessionConfig).toHaveBeenCalledWith(SESSION_ID, {
      providerOverride: 'cursor',
      modelOverride: 'claude-opus-5-5-medium',
    });
    expect(result.current.effectiveProvider).toBe('cursor');
    expect(result.current.effectiveEffort).toBe('medium');
  });

  it('writes the effort with the pick when the pick changed it', () => {
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));

    act(() => {
      result.current.onSelectRoute({
        provider: 'cursor',
        model: 'claude-opus-5-5-high',
        effort: 'high',
      });
    });

    expect(setSessionConfig).toHaveBeenCalledTimes(1);
    expect(setSessionConfig).toHaveBeenCalledWith(SESSION_ID, {
      providerOverride: 'cursor',
      modelOverride: 'claude-opus-5-5-high',
      effort: 'high',
    });
    expect(result.current.effectiveEffort).toBe('high');
  });

  it('writes the effort a pick shows when the saved one only looks lower on the old model', () => {
    const session = makeSession({
      effort: 'xhigh',
      providerPreference: {
        defaultProvider: 'anthropic',
        defaultModel: 'claude-sonnet-4-6',
        allowTurnOverride: true,
      },
    });
    const { result } = renderHook(() => useTurnRouting({ session }));
    expect(result.current.effectiveEffort).toBe('high');

    act(() => {
      result.current.onSelectRoute({
        provider: 'anthropic',
        model: 'claude-opus-5',
        effort: 'high',
      });
    });

    expect(setSessionConfig).toHaveBeenCalledTimes(1);
    expect(setSessionConfig).toHaveBeenCalledWith(SESSION_ID, {
      providerOverride: 'anthropic',
      modelOverride: 'claude-opus-5',
      effort: 'high',
    });
    expect(result.current.effort).toBe('high');
    expect(result.current.effectiveEffort).toBe('high');
  });

  it('writes the effort of a pick on an agent when the saved one only looks lower', () => {
    selectScout({ effort: 'xhigh', modelOverride: 'claude-sonnet-4-6' });
    useAppStore.setState({ agentEffortOverride: { [AGENT_ID]: 'xhigh' } });
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));
    expect(result.current.effectiveEffort).toBe('high');

    act(() => {
      result.current.onSelectRoute({
        provider: 'anthropic',
        model: 'claude-opus-5',
        effort: 'high',
      });
    });

    expect(setAgentConfig).toHaveBeenCalledWith(SESSION_ID, AGENT_ID, {
      providerOverride: 'anthropic',
      modelOverride: 'claude-opus-5',
      effort: 'high',
    });
    expect(useAppStore.getState().agentEffortOverride[AGENT_ID]).toBe('high');
  });

  it('ignores a pick when the session was created without per-turn routing overrides', () => {
    const session = makeSession({
      providerPreference: { defaultProvider: 'anthropic', allowTurnOverride: false },
    });
    const { result } = renderHook(() => useTurnRouting({ session }));

    act(() => {
      result.current.onSelectRoute({ provider: 'cursor', model: 'composer-2.5', effort: 'medium' });
    });

    expect(setSessionConfig).not.toHaveBeenCalled();
    expect(result.current.effectiveProvider).toBe('anthropic');
  });

  it('resets to the session default when no agent is selected', () => {
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));

    act(() => {
      result.current.onResetTurnOverride();
    });

    expect(setSessionConfig).toHaveBeenCalledWith(SESSION_ID, { providerOverride: null });
    expect(setSessionConfig).toHaveBeenCalledWith(SESSION_ID, { modelOverride: null });
    expect(setAgentConfig).not.toHaveBeenCalled();
  });
});

describe('useTurnRouting, shared model ids', () => {
  it('keeps the medium effort when a Cursor turn picks gemini-3.1-pro', () => {
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));

    act(() => {
      result.current.onSelectRoute({
        provider: 'cursor',
        model: 'gemini-3.1-pro',
        effort: 'medium',
      });
    });

    expect(result.current.effectiveProvider).toBe('cursor');
    expect(result.current.effectiveModel).toBe('gemini-3.1-pro');
    expect(result.current.effectiveEffort).toBe('medium');
    expect(setSessionConfig).not.toHaveBeenCalledWith(SESSION_ID, { effort: 'low' });
  });
});

describe('useTurnRouting, agent reference', () => {
  it('reads a scout pinned to haiku as its own reference, not an override', () => {
    selectScout();
    const session = makeSession({
      providerPreference: {
        defaultProvider: 'anthropic',
        defaultModel: 'opus-5',
        allowTurnOverride: true,
      },
    });
    const { result } = renderHook(() => useTurnRouting({ session }));

    expect(result.current.referenceProvider).toBe('anthropic');
    expect(result.current.referenceModel).toBe('haiku-5.5');
    expect(result.current.referenceEffort).toBe('medium');
    expect(result.current.effectiveProvider).toBe(result.current.referenceProvider);
    expect(result.current.effectiveModel).toBe(result.current.referenceModel);
  });

  it('initialises effort from the agent, not the session', () => {
    selectScout();
    const session = makeSession({ effort: 'high' });
    const { result } = renderHook(() => useTurnRouting({ session }));

    expect(result.current.effort).toBe('medium');
    expect(result.current.effectiveEffort).toBe('medium');
  });

  it('reset returns the agent to its reference, not the session default', () => {
    selectScout();
    const session = makeSession({
      providerPreference: {
        defaultProvider: 'anthropic',
        defaultModel: 'opus-5',
        allowTurnOverride: true,
      },
    });
    const { result } = renderHook(() => useTurnRouting({ session }));

    act(() => {
      result.current.onSelectRoute({ provider: 'anthropic', model: 'opus-5', effort: 'low' });
    });

    expect(result.current.effectiveModel).toBe('opus-5');
    expect(result.current.routingOverride?.explicit).toBe(true);

    act(() => {
      result.current.onResetTurnOverride();
    });

    expect(result.current.effectiveProvider).toBe('anthropic');
    expect(result.current.effectiveModel).toBe('haiku-5.5');
    expect(result.current.effectiveEffort).toBe('medium');
    expect(result.current.routingOverride?.explicit).toBe(false);
    expect(setAgentConfig).toHaveBeenLastCalledWith(SESSION_ID, AGENT_ID, {
      providerOverride: 'anthropic',
      modelOverride: 'haiku-5.5',
      effort: 'medium',
    });
    expect(setSessionConfig).not.toHaveBeenCalled();
  });

  it('reset realigns a provider excursion back to the reference', () => {
    selectScout();
    const { result } = renderHook(() => useTurnRouting({ session: makeSession() }));

    act(() => {
      result.current.onSelectRoute({ provider: 'cursor', model: 'composer-2.5', effort: 'low' });
    });

    expect(result.current.effectiveProvider).toBe('cursor');

    act(() => {
      result.current.onResetTurnOverride();
    });

    expect(result.current.effectiveProvider).toBe('anthropic');
    expect(result.current.effectiveModel).toBe('haiku-5.5');
    expect(setAgentConfig).toHaveBeenLastCalledWith(SESSION_ID, AGENT_ID, {
      providerOverride: 'anthropic',
      modelOverride: 'haiku-5.5',
      effort: 'medium',
    });
    expect(setSessionConfig).not.toHaveBeenCalled();
  });

  it('reads a workflow step pin as the weight of its model and picks an available model', () => {
    selectScout({
      stepId: 'step-1' as Agent['stepId'],
      workflowRunId: 'run-1' as Agent['workflowRunId'],
      providerOverride: undefined,
      modelOverride: undefined,
      effort: undefined,
    });
    useAppStore.setState({
      agentModelOverride: {},
      agentProviderOverride: {},
      agentEffortOverride: {},
      providers: [providerInfo({ id: 'anthropic' }), providerInfo({ id: 'codex' })],
      workspaceOverrides: {
        [WORKSPACE_ID]: {
          ...EMPTY_OVERRIDES,
          providerPool: [
            { id: 'anthropic', state: 'on' },
            { id: 'codex', state: 'off' },
          ],
        },
      },
      phaseTemplates: {
        ['ws-1' as WorkspaceId]: [
          {
            id: 'wf-1',
            workspaceId: 'ws-1',
            name: 'wf',
            description: '',
            steps: [
              {
                id: 'step-1',
                workflowId: 'wf-1',
                ordinal: 0,
                name: 'Scout',
                promptPrefix: '',
                role: 'scout',
                providerOverride: 'codex',
                modelOverride: 'gpt-5.6-sol',
                effort: 'high',
              },
            ],
            createdAt: NOW,
            updatedAt: NOW,
          },
        ] as never,
      },
    });
    const session = makeSession({
      workflowRuns: [
        {
          id: 'run-1',
          workflowId: 'wf-1',
          ordinal: 0,
          currentStep: 0,
          autoRun: false,
          triggerMode: 'manual',
          executionMode: 'static',
        },
      ] as never,
    });
    const { result } = renderHook(() => useTurnRouting({ session }));

    expect(result.current.referenceProvider).toBe('anthropic');
    expect(result.current.referenceModel).not.toBe('gpt-5.6-sol');
  });
});

describe('useTurnRouting, combo axes', () => {
  const cursorSession = (defaultModel?: string): Session =>
    makeSession({
      providerPreference: {
        defaultProvider: 'cursor',
        ...(defaultModel != null && { defaultModel }),
        allowTurnOverride: true,
      },
    });

  it('hands out an effective id and selection that keep the combo', () => {
    const { result } = renderHook(() => useTurnRouting({ session: cursorSession() }));

    act(() => {
      result.current.setSelectedModel('composer-2.5-fast');
    });

    expect(result.current.effectiveModelId).toBe('composer-2.5-fast');
    expect(result.current.effectiveSelection.toggles?.fast).toBe(true);
    expect(result.current.effectiveModel).toBe('composer-2.5');
  });

  it('calls a combo that differs from the reference an override', () => {
    const { result } = renderHook(() => useTurnRouting({ session: cursorSession() }));

    expect(result.current.isOverridden).toBe(false);

    act(() => {
      result.current.setSelectedModel('composer-2.5-fast');
    });

    expect(result.current.isOverridden).toBe(true);
  });

  it('calls a fast default the default', () => {
    const { result } = renderHook(() =>
      useTurnRouting({ session: cursorSession('composer-2.5-fast') }),
    );

    expect(result.current.effectiveModelId).toBe('composer-2.5-fast');
    expect(result.current.isOverridden).toBe(false);

    act(() => {
      result.current.setSelectedModel('composer-2.5');
    });

    expect(result.current.isOverridden).toBe(true);
  });

  it('reads a key and its cli id as the same pick', () => {
    const { result } = renderHook(() =>
      useTurnRouting({
        session: makeSession({
          providerPreference: {
            defaultProvider: 'anthropic',
            defaultModel: 'opus-5',
            allowTurnOverride: true,
          },
        }),
      }),
    );

    act(() => {
      result.current.setSelectedModel('claude-opus-5');
    });

    expect(result.current.isOverridden).toBe(false);
  });

  it('resets an agent back to the combo the reference names', () => {
    useAppStore.setState({
      selectedAgentId: { [SESSION_ID]: AGENT_ID },
      sessionPhaseRuns: {
        [SESSION_ID]: [makeScoutRow({ kind: 'implementer', providerOverride: 'cursor' })],
      },
      agentModelOverride: {},
      agentProviderOverride: { [AGENT_ID]: 'cursor' },
      agentEffortOverride: {},
      workspaceOverrides: {
        'ws-1': {
          roleModels: {
            implementer: { providerId: 'cursor', model: 'composer-2.5-fast', effort: 'medium' },
          },
        },
      } as never,
    });

    const { result } = renderHook(() => useTurnRouting({ session: cursorSession() }));

    expect(result.current.referenceModel).toBe('composer-2.5-fast');

    act(() => {
      result.current.onResetTurnOverride();
    });

    expect(setAgentConfig).toHaveBeenLastCalledWith(
      SESSION_ID,
      AGENT_ID,
      expect.objectContaining({ modelOverride: 'composer-2.5-fast' }),
    );
  });
});
