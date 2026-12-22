// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import type { MountGithubState } from '../../../store/types';
import type { MountId, ProjectId, PullRequestState, SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { ToastProvider } from '../../../shared/components/Toast';
import { useActionControls } from './index';

vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

type StoreState = ReturnType<StoryStore['getState']>;

const WORKSPACE = aWorkspace();
const PROJECT = aProject({ workspaceId: WORKSPACE.id, name: 'payments-api' });
const SESSION_A = aSession({ workspaceId: WORKSPACE.id });
const SESSION_B = aSession({ workspaceId: WORKSPACE.id });

const PR: PullRequestState = {
  number: 318,
  title: 'Ledger export',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'closed',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'feat/export',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-10-07T08:00:00Z',
};

const githubOf = ({
  projectId,
  number,
}: {
  readonly projectId: ProjectId;
  readonly number: number;
}): MountGithubState => ({
  mountId: MOUNT,
  projectId,
  revision: 1,
  repository: null,
  host: null,
  branch: PR.headBranch,
  prs: [],
  links: [],
  pr: { ...PR, number },
  linkedIssues: [],
  fetchedAt: null,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

const LATER_NUMBER = 319;
const mountOf = ({ name }: { readonly name: string }): MountId => JSON.parse(JSON.stringify(name));
const MOUNT = mountOf({ name: 'mount-payments-api' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const Wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ToastProvider>{children}</ToastProvider>
);

type Deferred = {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: Error) => void;
};

const deferred = (): Deferred => {
  let resolve: () => void = () => undefined;
  let reject: (error: Error) => void = () => undefined;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
};

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [WORKSPACE],
    projects: [PROJECT],
    sessions: [SESSION_A, SESSION_B],
    sessionGithub: {
      [SESSION_A.id]: githubOf({ projectId: PROJECT.id, number: PR.number }),
      [SESSION_B.id]: githubOf({ projectId: PROJECT.id, number: LATER_NUMBER }),
    },
    refreshSessionPrDetail: vi.fn<StoreState['refreshSessionPrDetail']>(async () => undefined),
    loadPullRequestView: vi.fn<StoreState['loadPullRequestView']>(async () => undefined),
  });
});

afterEach(() => {
  cleanup();
});

type ControlsParams = {
  readonly sessionId: SessionId;
  readonly scopeKey: string;
};

const useControls = ({ sessionId, scopeKey }: ControlsParams) =>
  useActionControls({
    target: {
      kind: 'pullRequest',
      sessionId,
      prNumber: sessionId === SESSION_A.id ? PR.number : LATER_NUMBER,
    },
    scopeKey,
  });

const REOPEN = 'pullRequest.reopen';

const mockReopen = (impl: StoreState['reopenPr']) => {
  const reopenPr = vi.fn<StoreState['reopenPr']>(impl);
  store.setState({ reopenPr });
  return reopenPr;
};

describe('useActionControls feedback', () => {
  it('reports the action as pending with its word while it runs, then clears it', async () => {
    const gate = deferred();
    mockReopen(() => gate.promise);
    const { result } = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );
    expect(result.current.actions.find((action) => action.id === REOPEN)?.pendingLabel).toBe(
      'Reopening…',
    );

    act(() => result.current.trigger({ actionId: REOPEN }));

    await waitFor(() => expect(result.current.pendingId).toBe(REOPEN));
    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.pendingId).toBeNull());
  });

  it('runs once when the button is pressed twice in the same tick', async () => {
    const gate = deferred();
    const reopenPr = mockReopen(() => gate.promise);
    const { result } = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );

    act(() => {
      result.current.trigger({ actionId: REOPEN });
      result.current.trigger({ actionId: REOPEN });
    });
    act(() => result.current.trigger({ actionId: REOPEN }));

    expect(reopenPr).toHaveBeenCalledTimes(1);
    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.pendingId).toBeNull());
  });

  it('keeps one outcome line after success, and the next action clears it', async () => {
    const reopenPr = mockReopen(async () => undefined);
    const { result } = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );

    act(() => result.current.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.outcome?.message).toBe('Reopened #318.'));
    expect(result.current.failure).toBeNull();
    expect(result.current.outcome?.actionId).toBe(REOPEN);

    const gate = deferred();
    reopenPr.mockImplementationOnce(() => gate.promise);
    act(() => result.current.trigger({ actionId: REOPEN }));
    expect(result.current.outcome).toBeNull();
    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.outcome?.message).toBe('Reopened #318.'));

    act(() => result.current.dismissOutcome());
    expect(result.current.outcome).toBeNull();
  });

  it('shows the failure and no outcome when the action throws, and Retry runs it again', async () => {
    const reopenPr = mockReopen(async () => {
      throw new Error('GitHub said no');
    });
    const { result } = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );

    act(() => result.current.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.failure?.message).toBe('GitHub said no'));
    expect(result.current.outcome).toBeNull();
    expect(result.current.pendingId).toBeNull();

    reopenPr.mockImplementationOnce(async () => undefined);
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.outcome?.message).toBe('Reopened #318.'));
    expect(result.current.failure).toBeNull();
    expect(reopenPr).toHaveBeenCalledTimes(2);
  });

  it('settles a retry with the real outcome, even when it fails again', async () => {
    const reopenPr = mockReopen(async () => {
      throw new Error('GitHub said no');
    });
    const { result, unmount } = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );
    act(() => result.current.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.failure).not.toBeNull());
    const retrySettled = result.current.retrySettled;
    unmount();

    const again = await retrySettled();
    expect(again.kind).toBe('failed');

    reopenPr.mockImplementationOnce(async () => undefined);
    const last = await retrySettled();
    expect(last.kind).toBe('ok');
    expect(reopenPr).toHaveBeenCalledTimes(3);
  });

  it('drops the late finish of an old scope and keeps the newer outcome', async () => {
    const oldGate = deferred();
    const reopenPr = mockReopen(() => oldGate.promise);
    const { result, rerender } = renderHook(useControls, {
      wrapper: Wrapper,
      initialProps: { sessionId: SESSION_A.id, scopeKey: SESSION_A.id },
    });

    act(() => result.current.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.pendingId).toBe(REOPEN));

    reopenPr.mockImplementationOnce(async () => undefined);
    rerender({ sessionId: SESSION_B.id, scopeKey: SESSION_B.id });
    expect(result.current.pendingId).toBeNull();

    act(() => result.current.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.outcome?.message).toBe('Reopened #319.'));
    expect(reopenPr).toHaveBeenNthCalledWith(2, SESSION_B.id, LATER_NUMBER, {
      hasFailureSurface: expect.any(Function),
    });

    await act(async () => oldGate.resolve());
    expect(result.current.outcome?.message).toBe('Reopened #319.');
    expect(result.current.pendingId).toBeNull();
  });

  it('drops the late failure of an old scope instead of showing it on the new one', async () => {
    const oldGate = deferred();
    mockReopen(() => oldGate.promise);
    const { result, rerender } = renderHook(useControls, {
      wrapper: Wrapper,
      initialProps: { sessionId: SESSION_A.id, scopeKey: SESSION_A.id },
    });

    act(() => result.current.trigger({ actionId: REOPEN }));
    rerender({ sessionId: SESSION_B.id, scopeKey: SESSION_B.id });
    await act(async () => oldGate.reject(new Error('late failure')));

    expect(result.current.failure).toBeNull();
    expect(result.current.outcome).toBeNull();
  });
});

type SurfacesParams = {
  readonly sessionId: SessionId;
};

const useTwoSurfaces = ({ sessionId }: SurfacesParams) => ({
  header: useControls({ sessionId, scopeKey: `${sessionId}:header` }),
  page: useControls({ sessionId, scopeKey: `${sessionId}:page` }),
});

const useTwoPullRequests = () => ({
  first: useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
  second: useControls({ sessionId: SESSION_B.id, scopeKey: SESSION_B.id }),
});

describe('useActionControls on one shared run per target', () => {
  it('shows one busy mark on every surface of a pull request and ignores the second press', async () => {
    const gate = deferred();
    const reopenPr = mockReopen(() => gate.promise);
    const { result } = renderHook(() => useTwoSurfaces({ sessionId: SESSION_A.id }), {
      wrapper: Wrapper,
    });

    act(() => result.current.header.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.page.pendingId).toBe(REOPEN));
    act(() => result.current.page.trigger({ actionId: REOPEN }));
    expect(reopenPr).toHaveBeenCalledTimes(1);

    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.page.outcome?.message).toBe('Reopened #318.'));
    expect(result.current.header.outcome?.message).toBe('Reopened #318.');
    expect(result.current.page.pendingId).toBeNull();
  });

  it('keeps two pull requests apart: one pending never holds the other', async () => {
    const gate = deferred();
    const reopenPr = mockReopen(() => gate.promise);
    const { result } = renderHook(useTwoPullRequests, { wrapper: Wrapper });

    act(() => result.current.first.trigger({ actionId: REOPEN }));
    reopenPr.mockImplementationOnce(async () => undefined);
    act(() => result.current.second.trigger({ actionId: REOPEN }));

    await waitFor(() => expect(result.current.second.outcome?.message).toBe('Reopened #319.'));
    await waitFor(() => expect(result.current.first.pendingId).toBe(REOPEN));
    expect(result.current.first.outcome).toBeNull();
    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.first.outcome?.message).toBe('Reopened #318.'));
  });

  it('keeps a failure on every surface until one of them retries it', async () => {
    const reopenPr = mockReopen(async () => {
      throw new Error('GitHub said no');
    });
    const { result } = renderHook(() => useTwoSurfaces({ sessionId: SESSION_A.id }), {
      wrapper: Wrapper,
    });

    act(() => result.current.header.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.page.failure?.message).toBe('GitHub said no'));

    reopenPr.mockImplementationOnce(async () => undefined);
    act(() => result.current.page.retry());
    await waitFor(() => expect(result.current.header.outcome?.message).toBe('Reopened #318.'));
    expect(result.current.header.failure).toBeNull();
  });

  it('never clears a pending run on dismiss', async () => {
    const gate = deferred();
    mockReopen(() => gate.promise);
    const { result } = renderHook(() => useTwoSurfaces({ sessionId: SESSION_A.id }), {
      wrapper: Wrapper,
    });

    act(() => result.current.header.trigger({ actionId: REOPEN }));
    act(() => result.current.page.dismissOutcome());
    act(() => result.current.page.dismissFailure());

    await waitFor(() => expect(result.current.header.pendingId).toBe(REOPEN));
    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.header.outcome?.message).toBe('Reopened #318.'));
  });

  it('still shows the result when the surface that started it is gone', async () => {
    const gate = deferred();
    mockReopen(() => gate.promise);
    const first = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );
    act(() => first.result.current.trigger({ actionId: REOPEN }));
    first.unmount();

    const second = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );
    await waitFor(() => expect(second.result.current.pendingId).toBe(REOPEN));
    await act(async () => gate.resolve());
    await waitFor(() => expect(second.result.current.outcome?.message).toBe('Reopened #318.'));
  });

  it('forgets a settled run once every surface is gone', async () => {
    mockReopen(async () => undefined);
    const first = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );
    act(() => first.result.current.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(first.result.current.outcome?.message).toBe('Reopened #318.'));
    first.unmount();
    expect(store.getState().actionRuns).toEqual({});

    const second = renderHook(
      () => useControls({ sessionId: SESSION_A.id, scopeKey: SESSION_A.id }),
      { wrapper: Wrapper },
    );
    expect(second.result.current.outcome).toBeNull();
    expect(second.result.current.failure).toBeNull();
  });

  it('forgets a failure when the last surface leaves', async () => {
    mockReopen(async () => {
      throw new Error('GitHub said no');
    });
    const { result, unmount } = renderHook(() => useTwoSurfaces({ sessionId: SESSION_A.id }), {
      wrapper: Wrapper,
    });
    act(() => result.current.header.trigger({ actionId: REOPEN }));
    await waitFor(() => expect(result.current.page.failure?.message).toBe('GitHub said no'));

    unmount();

    expect(store.getState().actionRuns).toEqual({});
    expect(store.getState().actionRunSurfaces).toEqual({});
  });
});

const CLOSE = 'pullRequest.close';
const CONVERT = 'pullRequest.convertToDraft';

describe('useActionControls confirm on a shared run', () => {
  it('keeps the confirm panel open when another surface started a run in between', async () => {
    store.setState({
      sessionGithub: {
        [SESSION_A.id]: {
          ...githubOf({ projectId: PROJECT.id, number: PR.number }),
          pr: { ...PR, state: 'open' },
        },
      },
    });
    const gate = deferred();
    const convertPrToDraft = vi.fn<StoreState['convertPrToDraft']>(() => gate.promise);
    const closePr = vi.fn<StoreState['closePr']>(async () => undefined);
    store.setState({ convertPrToDraft, closePr });
    const { result } = renderHook(() => useTwoSurfaces({ sessionId: SESSION_A.id }), {
      wrapper: Wrapper,
    });

    act(() => result.current.header.trigger({ actionId: CLOSE }));
    expect(result.current.header.confirming?.id).toBe(CLOSE);
    act(() => result.current.page.trigger({ actionId: CONVERT }));
    await waitFor(() => expect(result.current.page.pendingId).toBe(CONVERT));

    await act(async () => result.current.header.confirm());
    expect(closePr).not.toHaveBeenCalled();
    expect(result.current.header.confirming?.id).toBe(CLOSE);

    await act(async () => gate.resolve());
    await waitFor(() => expect(result.current.header.pendingId).toBeNull());
    await act(async () => result.current.header.confirm());
    expect(closePr).toHaveBeenCalledTimes(1);
    expect(result.current.header.confirming).toBeNull();
  });
});
