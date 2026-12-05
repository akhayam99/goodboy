// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import type { IntegrationBinding, WorkflowRunId } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { pressShortcut } from '../../../__tests__/helpers/pressKey';
import { linkIssueEventName } from '../../../features/actions/kinds/session';
import { useAppShortcuts } from './index';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const session = aSession({ workspaceId: workspace.id, goal: 'Retry failed webhook deliveries' });
const RUN_ID: WorkflowRunId = JSON.parse(JSON.stringify('lens-keys-run'));

const linearBinding: IntegrationBinding = {
  id: JSON.parse(JSON.stringify('lens-keys-linear')),
  workspaceId: workspace.id,
  projectId: null,
  credentialId: JSON.parse(JSON.stringify('lens-keys-credential')),
  createdAt: session.createdAt,
  updatedAt: session.updatedAt,
  provider: 'linear',
  config: { workspaceUrlKey: 'harborline', viewerUserId: 'harborline', viewerName: 'Harborline' },
};

let useAppStore: StoryStore;

const Harness = () => {
  useAppShortcuts({
    armDeleteConfirm: () => undefined,
    openPalette: () => undefined,
    openSettings: () => undefined,
    openNewChat: () => undefined,
    openShortcutHelp: () => undefined,
  });
  return null;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [] });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
    currentSessionId: session.id,
    sessionBranches: { [session.id]: 'feature/retry-webhooks' },
    appStudio: null,
  });
});

afterEach(cleanup);

const lensOfSession = () => useAppStore.getState().activeLens[session.id] ?? null;

describe('the lens chords of a session', () => {
  it('opens each lens on its own chord and leaves the Overview on the overview chord', () => {
    render(<Harness />);

    pressShortcut({ id: 'lens.workflows' });
    expect(lensOfSession()).toBe('workflows');

    pressShortcut({ id: 'lens.context' });
    expect(lensOfSession()).toBe('context');

    pressShortcut({ id: 'lens.plans' });
    expect(lensOfSession()).toBe('plans');

    pressShortcut({ id: 'lens.overview' });
    expect(lensOfSession()).toBeNull();
  });

  it('lands on the Runs list when its chord is pressed on a run, and stays when pressed on the list', () => {
    useAppStore.setState({
      activeLens: { [session.id]: 'workflows' },
      focusedWorkflowRunId: { [session.id]: RUN_ID },
    });
    render(<Harness />);

    pressShortcut({ id: 'lens.workflows' });
    expect(useAppStore.getState().focusedWorkflowRunId[session.id] ?? null).toBeNull();
    expect(lensOfSession()).toBe('workflows');

    const navigate = vi.fn(useAppStore.getState().navigate);
    useAppStore.setState({ navigate });
    pressShortcut({ id: 'lens.workflows' });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('opens the branch page on Review, and Files from the overview, which a second press leaves', () => {
    render(<Harness />);

    pressShortcut({ id: 'lens.review' });
    expect(lensOfSession()).toBe('branch');

    pressShortcut({ id: 'lens.overview' });
    pressShortcut({ id: 'lens.files' });
    expect(lensOfSession()).toBe('files');

    pressShortcut({ id: 'lens.files' });
    expect(lensOfSession()).toBeNull();
  });

  it('opens the issue lens of a tool only when that tool is connected', async () => {
    const heard = vi.fn();
    const name = linkIssueEventName({ sessionId: session.id });
    window.addEventListener(name, heard);
    render(<Harness />);

    pressShortcut({ id: 'lens.linear' });
    expect(lensOfSession()).toBeNull();
    expect(heard).not.toHaveBeenCalled();

    act(() => {
      useAppStore.setState({ workspaceIntegrations: { [workspace.id]: [linearBinding] } });
    });
    pressShortcut({ id: 'lens.linear' });
    expect(lensOfSession()).toBe('context');
    await vi.waitFor(() => expect(heard).toHaveBeenCalledTimes(1));
    window.removeEventListener(name, heard);
  });
});

describe('the history chords', () => {
  it('walks the history back and forward on the bracket chords and on the mouse buttons', () => {
    const other = aSession({ workspaceId: workspace.id, goal: 'Rotate payments-api keys' });
    useAppStore.setState({ sessions: [session, other] });
    render(<Harness />);
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId: other.id }) });
    expect(useAppStore.getState().currentSessionId).toBe(other.id);

    pressShortcut({ id: 'nav.back' });
    expect(useAppStore.getState().currentSessionId).toBe(session.id);

    pressShortcut({ id: 'nav.forward' });
    expect(useAppStore.getState().currentSessionId).toBe(other.id);

    act(() => {
      window.dispatchEvent(new MouseEvent('mouseup', { button: 3 }));
    });
    expect(useAppStore.getState().currentSessionId).toBe(session.id);

    act(() => {
      window.dispatchEvent(new MouseEvent('mouseup', { button: 4 }));
    });
    expect(useAppStore.getState().currentSessionId).toBe(other.id);

    act(() => {
      window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    });
    expect(useAppStore.getState().currentSessionId).toBe(other.id);
  });
});
