// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { useKeepAliveSessions } from '.';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const OTHER = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const sessionId = (value: string) => brandId<SessionId>({ value });

type Props = {
  readonly workspaceId: WorkspaceId | null;
  readonly currentSessionId: SessionId | null;
};

describe('useKeepAliveSessions', () => {
  it('keeps the last five sessions rendered, newest last', () => {
    const initialProps: Props = { workspaceId: WORKSPACE, currentSessionId: sessionId('s1') };
    const { result, rerender } = renderHook((props: Props) => useKeepAliveSessions(props), {
      initialProps,
    });
    for (const id of ['s2', 's3', 's4', 's5', 's6']) {
      rerender({ workspaceId: WORKSPACE, currentSessionId: sessionId(id) });
    }

    expect(result.current.renderedIds).toEqual(['s2', 's3', 's4', 's5', 's6']);
    expect(result.current.activeId).toBe('s6');
  });

  it('moves a revisited session to the end without a duplicate', () => {
    const initialProps: Props = { workspaceId: WORKSPACE, currentSessionId: sessionId('s1') };
    const { result, rerender } = renderHook((props: Props) => useKeepAliveSessions(props), {
      initialProps,
    });
    rerender({ workspaceId: WORKSPACE, currentSessionId: sessionId('s2') });
    rerender({ workspaceId: WORKSPACE, currentSessionId: sessionId('s1') });

    expect(result.current.renderedIds).toEqual(['s2', 's1']);
  });

  it('drops the kept sessions when the workspace changes', () => {
    const initialProps: Props = { workspaceId: WORKSPACE, currentSessionId: sessionId('s1') };
    const { result, rerender } = renderHook((props: Props) => useKeepAliveSessions(props), {
      initialProps,
    });
    rerender({ workspaceId: OTHER, currentSessionId: null });

    expect(result.current.renderedIds).toEqual([]);
  });
});
