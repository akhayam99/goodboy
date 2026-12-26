// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type {
  ProjectId,
  Session,
  SessionId,
  SessionProjectMount,
  TelemetryRecord,
  WorkspaceId,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';

vi.mock('../../store/store', async () => {
  const zustand = await import('zustand');
  return {
    useAppStore: zustand.create(() => ({
      selectedProjectIds: {},
      getSelectedProjectIds: () => undefined,
      sessionProjectMounts: {},
      sessionTelemetry: {},
      scriptRuns: {},
      sessions: [],
      archivedSessions: {},
      projectScripts: {},
      projects: [],
    })),
  };
});

import { useAppStore } from '../../store/store';
import { useProjectFilteredSessions } from '../../store/slices/sessionFilters/selectors';
import { useSessionById, useTelemetryForSessions } from '../../store/slices/sessions/selectors';
import { selectProjectById } from '../../store/slices/projects/selectProjectById';
import { useRunningScripts } from '../../features/scripts/hooks/useRunningScripts';

const viewSession = { id: 'session-in-view' } as Session;
const mount = { projectId: 'project-ledger' } as SessionProjectMount;
const scriptSession = {
  id: 'session-in-view',
  goal: 'Ship ledger-core',
  workspaceId: 'workspace-acme',
} as Session;
const record = { kind: 'turn', estimatedCostUsd: 0.4 } as TelemetryRecord;

type CountedParams<T> = {
  readonly useValue: () => T;
};

const renderCounted = <T,>({ useValue }: CountedParams<T>) => {
  const counter = { renders: 0 };
  const rendered = renderHook(() => {
    counter.renders += 1;
    return useValue();
  });
  return { ...rendered, counter };
};

afterEach(cleanup);

describe('whole-map store keys stay out of consumers that render a few sessions', () => {
  it('writing mounts of a session out of view does not re-render the project filter', () => {
    useAppStore.setState({ sessionProjectMounts: { [viewSession.id]: [mount] } });
    const sessions = [viewSession];
    const { counter, result } = renderCounted({
      useValue: () => useProjectFilteredSessions({ workspaceId: null, sessions }),
    });
    const first = result.current;
    const before = counter.renders;

    act(() =>
      useAppStore.setState((state) => ({
        sessionProjectMounts: { ...state.sessionProjectMounts, 'session-elsewhere': [mount] },
      })),
    );
    expect(counter.renders).toBe(before);
    expect(result.current).toBe(first);

    act(() =>
      useAppStore.setState((state) => ({
        sessionProjectMounts: { ...state.sessionProjectMounts, [viewSession.id]: [] },
      })),
    );
    expect(counter.renders).toBeGreaterThan(before);
  });

  it('writing telemetry of a session out of view does not re-render spend or the rollup', () => {
    useAppStore.setState({ sessionTelemetry: { [viewSession.id]: [record] } });
    const sessions = [viewSession];
    const { counter, result } = renderCounted({
      useValue: () => useTelemetryForSessions({ sessions }),
    });
    const first = result.current;
    const before = counter.renders;

    act(() =>
      useAppStore.setState((state) => ({
        sessionTelemetry: { ...state.sessionTelemetry, 'session-elsewhere': [record] },
      })),
    );
    expect(counter.renders).toBe(before);
    expect(result.current).toBe(first);
  });

  it('streaming script output does not re-render the top bar running scripts', () => {
    const pending = { status: 'pending', result: null, runId: 'run-1', startedAt: 10 } as const;
    useAppStore.setState({
      sessions: [scriptSession],
      scriptRuns: { [viewSession.id]: { 'script-test': pending } },
    });
    const { counter, result } = renderCounted({ useValue: () => useRunningScripts() });
    const first = result.current;
    const before = counter.renders;
    expect(first).toEqual([expect.objectContaining({ scriptId: 'script-test', startedAt: 10 })]);

    act(() =>
      useAppStore.setState({
        scriptRuns: { [viewSession.id]: { 'script-test': { ...pending, output: 'line 1' } } },
      }),
    );
    expect(counter.renders).toBe(before);
    expect(result.current).toBe(first);

    act(() =>
      useAppStore.setState({
        scriptRuns: {
          [viewSession.id]: {
            'script-test': { status: 'ok', result: null, runId: 'run-1', startedAt: 10 },
          },
        },
      }),
    );
    expect(result.current).toEqual([]);
  });
});

describe('lookups by id hand back the row the store holds', () => {
  const ledger = aSession({
    id: 'session-ledger' as SessionId,
    workspaceId: 'workspace-acme' as WorkspaceId,
  });
  const notify = aSession({
    id: 'session-notify' as SessionId,
    workspaceId: 'workspace-acme' as WorkspaceId,
  });
  const ledgerProject = aProject({ id: 'project-ledger' as ProjectId, name: 'ledger-core' });
  const notifyProject = aProject({ id: 'project-notify' as ProjectId, name: 'notify-relay' });

  it('keeps the same session and skips the render when another session is written', () => {
    useAppStore.setState({ sessions: [ledger, notify], archivedSessions: {} });
    const { counter, result } = renderCounted({ useValue: () => useSessionById(ledger.id) });
    expect(result.current).toBe(ledger);
    const before = counter.renders;

    act(() => useAppStore.setState({ sessions: [ledger, { ...notify, goal: 'retries' }] }));
    expect(counter.renders).toBe(before);
    expect(result.current).toBe(ledger);

    act(() => useAppStore.setState({ projectScripts: {} }));
    expect(counter.renders).toBe(before);
  });

  it('renders again with the new row when that session is replaced', () => {
    useAppStore.setState({ sessions: [ledger, notify], archivedSessions: {} });
    const { counter, result } = renderCounted({ useValue: () => useSessionById(ledger.id) });
    const before = counter.renders;
    const renamed = { ...ledger, goal: 'ledger-core audit' };

    act(() => useAppStore.setState({ sessions: [renamed, notify] }));

    expect(counter.renders).toBeGreaterThan(before);
    expect(result.current).toBe(renamed);
  });

  it('keeps the same project and skips the render when another project is written', () => {
    useAppStore.setState({ projects: [ledgerProject, notifyProject] });
    const { counter, result } = renderCounted({
      useValue: () => useAppStore((state) => selectProjectById(state, ledgerProject.id)),
    });
    expect(result.current).toBe(ledgerProject);
    const before = counter.renders;

    act(() =>
      useAppStore.setState({
        projects: [ledgerProject, { ...notifyProject, baseBranch: 'develop' }],
      }),
    );

    expect(counter.renders).toBe(before);
    expect(result.current).toBe(ledgerProject);
  });
});
