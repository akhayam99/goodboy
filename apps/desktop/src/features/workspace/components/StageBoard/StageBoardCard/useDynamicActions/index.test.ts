// @vitest-environment happy-dom

import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@goodboy/types';
import type { BoardNavigation } from '../../useBoardNavigation';

const { state } = vi.hoisted(() => ({
  state: {
    sessionOpenQuestions: {} as Record<string, ReadonlyArray<{ status: string }>>,
    sessionEvents: {} as Record<string, ReadonlyArray<unknown>>,
    ensureProjectMounted: vi.fn(async () => undefined),
    emitNotification: vi.fn(async () => undefined),
    requestReviewLaunch: vi.fn(),
    navigate: vi.fn(),
    currentSessionId: 'other' as string,
    activeLens: {} as Record<string, string>,
    branchTab: {} as Record<string, string>,
    branchThreadId: {} as Record<string, string | null>,
    hasUnread: false,
    fixableThreadIds: [] as ReadonlyArray<string>,
  },
}));

vi.mock('../../../../../../store', () => ({
  useAppStore: Object.assign((selector: (s: typeof state) => unknown) => selector(state), {
    getState: () => state,
  }),
  useSessionHasUnread: () => state.hasUnread,
}));

vi.mock('../../../../../resolve/useFixableThreadIds', () => ({
  useFixableThreadIds: () => state.fixableThreadIds,
}));

import { SUGGESTION_ICONS } from '../../../../../suggestions/suggestionIcons';
import { useDynamicActions } from './index';

const nav = {
  openQuestions: vi.fn(),
  openPullRequest: vi.fn(),
  openReview: vi.fn(),
  openUnreadReply: vi.fn(),
} as unknown as BoardNavigation;

const sessionWith = (): Session => ({ id: 'sess-1' }) as unknown as Session;

const mountEvent = ({
  id,
  kind,
  projectId = 'project-web',
  projectName = 'web',
}: {
  readonly id: string;
  readonly kind: string;
  readonly projectId?: string;
  readonly projectName?: string;
}) => ({
  id,
  sessionId: 'sess-1',
  kind,
  payload: { projectId, projectName, reason: 'needs the router' },
  createdAt: '2026-01-01T00:00:00Z',
});

beforeEach(() => {
  state.sessionOpenQuestions = {};
  state.sessionEvents = {};
  state.fixableThreadIds = [];
  state.hasUnread = false;
  state.ensureProjectMounted.mockClear();
  state.emitNotification.mockClear();
  (nav.openQuestions as ReturnType<typeof vi.fn>).mockClear();
  state.requestReviewLaunch.mockClear();
  state.navigate.mockClear();
  (nav.openReview as ReturnType<typeof vi.fn>).mockClear();
  (nav.openUnreadReply as ReturnType<typeof vi.fn>).mockClear();
});
afterEach(() => vi.clearAllMocks());

describe('useDynamicActions', () => {
  it('yields no actions for an idle building session', () => {
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    expect(result.current).toHaveLength(0);
  });

  it('surfaces an open-questions action that routes to the questions lens', () => {
    state.sessionOpenQuestions = { 'sess-1': [{ status: 'open' }, { status: 'answered' }] };
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    const action = result.current.find((a) => a.key === 'questions');
    expect(action?.label).toBe('1 open question');
    action?.onClick();
    expect(nav.openQuestions).toHaveBeenCalledWith(sessionWith());
  });

  it('does not produce a github action for PR attention', () => {
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    expect(result.current.some((a) => a.key === 'github')).toBe(false);
  });

  it('surfaces an unread action when the session has unread replies', () => {
    state.hasUnread = true;
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    expect(result.current.some((a) => a.key === 'unread')).toBe(true);
  });

  it('opens the reply through the board navigation when the unread action is pressed', () => {
    state.hasUnread = true;
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    result.current.find((a) => a.key === 'unread')?.onClick();
    expect(nav.openUnreadReply).toHaveBeenCalledWith(sessionWith());
  });

  it('speaks the suggester vocabulary on the questions action', () => {
    state.sessionOpenQuestions = { 'sess-1': [{ status: 'open' }] };
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    expect(result.current.find((a) => a.key === 'questions')?.icon).toBe(
      SUGGESTION_ICONS['answer-questions'],
    );
  });

  it('mounts a proposed project from the card', () => {
    state.sessionEvents = {
      'sess-1': [mountEvent({ id: 'event-1', kind: 'project_materialization_proposed' })],
    };
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));

    const action = result.current.find((a) => a.key === 'mount:project-web');
    expect(action?.label).toBe('Mount web');
    expect(action?.icon).toBe(SUGGESTION_ICONS['mount-project']);
    expect(action?.tone).toBe('warning');

    action?.onClick();
    expect(state.ensureProjectMounted).toHaveBeenCalledWith({
      sessionId: 'sess-1',
      projectId: 'project-web',
      reason: 'needs the router',
    });
  });

  it('drops a mount action once the proposal is dismissed', () => {
    state.sessionEvents = {
      'sess-1': [
        mountEvent({ id: 'event-1', kind: 'project_materialization_proposed' }),
        mountEvent({ id: 'event-2', kind: 'project_materialization_dismissed' }),
      ],
    };
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    expect(result.current.some((a) => a.key.startsWith('mount:'))).toBe(false);
  });

  it('caps the card at two mount actions', () => {
    state.sessionEvents = {
      'sess-1': [
        mountEvent({ id: 'e-1', kind: 'project_materialization_proposed', projectId: 'p-1' }),
        mountEvent({ id: 'e-2', kind: 'project_materialization_proposed', projectId: 'p-2' }),
        mountEvent({ id: 'e-3', kind: 'project_materialization_proposed', projectId: 'p-3' }),
      ],
    };
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    expect(result.current.filter((a) => a.key.startsWith('mount:'))).toHaveLength(2);
  });

  it('opens the fix panel with the fixable comments of the source and never launches', () => {
    state.fixableThreadIds = ['t1', 't2'];
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));

    const action = result.current.find((a) => a.key === 'resolve');
    expect(action?.label).toBe('Fix 2');
    expect(action?.icon).toBe(SUGGESTION_ICONS['resolve-threads']);

    action?.onClick();
    expect(state.requestReviewLaunch).toHaveBeenCalledWith({
      sessionId: 'sess-1',
      threadIds: ['t1', 't2'],
    });
    expect(state.navigate).toHaveBeenCalledOnce();
    expect(nav.openReview).not.toHaveBeenCalled();
  });

  it('counts a GitLab or Bitbucket comment the same way, with no GitHub pull request', () => {
    state.fixableThreadIds = ['gitlab:d-1'];
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));

    expect(result.current.find((a) => a.key === 'resolve')?.label).toBe('Fix 1');
  });

  it('withholds the resolve action when nothing is fixable', () => {
    const { result } = renderHook(() => useDynamicActions(sessionWith(), nav));
    expect(result.current.some((a) => a.key === 'resolve')).toBe(false);
  });
});
