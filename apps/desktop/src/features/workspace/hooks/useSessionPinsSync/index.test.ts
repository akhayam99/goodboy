import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { useAppStore } from '../../../../store';
import { useSessionPinsSync } from './index';

const SETTLED_MS = 1_000;

const HARBORLINE = 'workspace-harborline' as WorkspaceId;
const NORTHWIND = 'workspace-northwind' as WorkspaceId;

const loadSessionPins = vi.fn(async () => undefined);
const original = useAppStore.getState();

beforeEach(() => {
  vi.useFakeTimers();
  loadSessionPins.mockClear();
  useAppStore.setState({ currentWorkspaceId: HARBORLINE, loadSessionPins });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  useAppStore.setState({
    currentWorkspaceId: original.currentWorkspaceId,
    loadSessionPins: original.loadSessionPins,
    sessions: original.sessions,
    archivedSessions: original.archivedSessions,
    shellStage: original.shellStage,
    reconcileShellStage: original.reconcileShellStage,
  });
});

describe('useSessionPinsSync', () => {
  it('reads the pins of the open workspace when it mounts', () => {
    renderHook(() => useSessionPinsSync());

    expect(loadSessionPins).toHaveBeenCalledTimes(1);
    expect(loadSessionPins).toHaveBeenCalledWith({ workspaceId: HARBORLINE });
  });

  it('reads again for another workspace as soon as it opens', () => {
    renderHook(() => useSessionPinsSync());
    loadSessionPins.mockClear();

    act(() => useAppStore.setState({ currentWorkspaceId: NORTHWIND }));

    expect(loadSessionPins).toHaveBeenCalledTimes(1);
    expect(loadSessionPins).toHaveBeenCalledWith({ workspaceId: NORTHWIND });
  });

  it('reads once when focus and visibility fire together', () => {
    renderHook(() => useSessionPinsSync());
    loadSessionPins.mockClear();

    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    vi.advanceTimersByTime(SETTLED_MS);

    expect(loadSessionPins).toHaveBeenCalledTimes(1);
    expect(loadSessionPins).toHaveBeenCalledWith({ workspaceId: HARBORLINE });
  });

  it('stays quiet with no workspace open', () => {
    useAppStore.setState({ currentWorkspaceId: null });
    renderHook(() => useSessionPinsSync());

    window.dispatchEvent(new Event('focus'));
    vi.advanceTimersByTime(SETTLED_MS);

    expect(loadSessionPins).not.toHaveBeenCalled();
  });

  it('drops a pending read on unmount and survives a failed read', () => {
    loadSessionPins.mockRejectedValueOnce(new Error('database is locked'));
    const { unmount } = renderHook(() => useSessionPinsSync());
    loadSessionPins.mockClear();

    window.dispatchEvent(new Event('focus'));
    unmount();
    vi.advanceTimersByTime(SETTLED_MS);

    expect(loadSessionPins).not.toHaveBeenCalled();
  });

  it('closes the pane of a session archived while it is on the stage', () => {
    const ledger = brandId<SessionId>({ value: 'session-ledger-core' });
    const notify = brandId<SessionId>({ value: 'session-notify-relay' });
    const reconcileShellStage = vi.fn(async () => undefined);
    useAppStore.setState({
      reconcileShellStage,
      sessions: [aSession({ id: ledger, workspaceId: HARBORLINE })],
      archivedSessions: { [HARBORLINE]: [aSession({ id: notify, workspaceId: HARBORLINE })] },
      shellStage: {
        [HARBORLINE]: {
          kind: 'split',
          axis: 'row',
          weights: [0.5, 0.5],
          children: [
            { kind: 'leaf', id: ledger },
            { kind: 'leaf', id: notify },
          ],
        },
      },
    });
    renderHook(() => useSessionPinsSync());

    act(() => useAppStore.setState({ sessions: [...useAppStore.getState().sessions] }));

    expect(reconcileShellStage).toHaveBeenCalledWith({
      workspaceId: HARBORLINE,
      liveIds: [ledger],
    });
  });

  it('asks nothing while the last session of a page with a tool is gone', () => {
    const gone = brandId<SessionId>({ value: 'session-notify-relay' });
    const ledger = brandId<SessionId>({ value: 'session-ledger-core' });
    const reconcileShellStage = vi.fn(async () => undefined);
    useAppStore.setState({
      reconcileShellStage,
      sessions: [aSession({ id: ledger, workspaceId: HARBORLINE })],
      shellStage: {
        [HARBORLINE]: {
          kind: 'split',
          axis: 'row',
          weights: [0.5, 0.5],
          children: [
            { kind: 'tool', key: 'terminal' },
            { kind: 'leaf', id: gone },
          ],
        },
      },
    });
    renderHook(() => useSessionPinsSync());

    for (let change = 0; change < 20; change += 1) {
      act(() => useAppStore.setState({ sessions: [...useAppStore.getState().sessions] }));
    }

    expect(reconcileShellStage).not.toHaveBeenCalled();
  });
});
