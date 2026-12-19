// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../../store/storyHarness')).repoModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type Workflow, type WorkflowId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  StudioFrameContext,
  type StudioFrameHandle,
} from '../../../shared/components/StudioShell/studioFrameContext';
import { goUp } from '../../../shared/keyboard/goUp';
import { destinationStudioOf } from '../../../store/slices/navigation/destinationStudioOf';
import { resolveChangelogScreenOverlay } from '../../../features/changelog/resolveChangelogScreenOverlay';
import { openWorkflowsPage } from '../../../features/settings/openWorkflowsPage';
import { WorkspacePage } from './index';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const WORKFLOW_ID = brandId<WorkflowId>({ value: 'workflow-fix-a-bug' });
const WAIT = { timeout: 5_000 };

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

const FIX_A_BUG = {
  id: WORKFLOW_ID,
  workspaceId: WORKSPACE_ID,
  name: 'Fix a bug',
  description: '',
  steps: [
    {
      id: 'step-1',
      role: 'planner',
      ordinal: 0,
      name: 'Plan',
      promptPrefix: 'Write the plan',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  isPreset: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} as unknown as Workflow;

const WORKFLOWS_PLACE = { kind: 'workspace', tab: 'workflows', section: null };

let useAppStore: StoryStore;

const trailSlot = document.createElement('div');

const FRAME: StudioFrameHandle = {
  setDrawer: null,
  setChrome: () => undefined,
  requestClose: () => undefined,
  trailSlot,
  claimTrail: () => () => undefined,
};

const Harness = () => {
  const studio = useAppStore((state) => state.appStudio);
  if (studio?.kind !== 'workspace') {
    return null;
  }
  return (
    <ToastProvider>
      <StudioFrameContext value={FRAME}>
        <WorkspacePage
          workspace={workspace}
          tab={studio.tab}
          section={studio.section ?? null}
          onClose={() => undefined}
        />
      </StudioFrameContext>
    </ToastProvider>
  );
};

const trail = () => screen.getByRole('navigation', { name: /breadcrumb|trail/i });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  document.body.appendChild(trailSlot);
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: WORKSPACE_ID,
    phaseTemplates: { [WORKSPACE_ID]: [FIX_A_BUG] },
    stepLibrary: { [WORKSPACE_ID]: [] },
    loadPhaseTemplates: async () => undefined,
    loadStepLibrary: async () => undefined,
  });
});

afterEach(() => {
  cleanup();
  trailSlot.remove();
});

describe('the Workflows tab', () => {
  it('sits between Projects and Rules, and lists the workflows with Saved steps', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_PLACE as never });
    render(<Harness />);

    expect(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT)).toBeDefined();
    const tabs = within(screen.getByRole('tablist', { name: 'Workspace sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(['Projects', 'Workflows', 'Rules', 'Models']);
    expect(screen.getByRole('tab', { name: 'Workflows' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.queryByRole('tab', { name: 'Run defaults' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Open saved steps' })).toBeDefined();
  });

  it('keeps New workflow as the only filled button of the tab', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_PLACE as never });
    const { container } = render(<Harness />);
    await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT);

    const filled = Array.from(container.querySelectorAll('button[data-variant="primary"]')).map(
      (button) => button.textContent,
    );
    expect(filled).toEqual(['New workflow']);
  });

  it('opens a workflow under the tab with the crumbs Harborline, Workflows and its name', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_PLACE as never });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT));

    const crumbs = trail();
    expect(within(crumbs).getByText('Harborline')).toBeDefined();
    expect(within(crumbs).getByText('Workflows')).toBeDefined();
    expect(within(crumbs).getByText('Fix a bug')).toBeDefined();
    expect(screen.queryByRole('tablist', { name: 'Workspace sections' })).toBeNull();
  });

  it('goes up one step on Esc, from the workflow to the list', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_PLACE as never });
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT));
    await screen.findByRole('navigation', {}, WAIT);

    goUp({});

    expect(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT)).toBeDefined();
    expect(screen.getByRole('tablist', { name: 'Workspace sections' })).toBeDefined();
  });

  it('opens Saved steps under the tab with its own crumbs and goes back on Esc', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_PLACE as never });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open saved steps' }, WAIT));

    const crumbs = trail();
    expect(within(crumbs).getByText('Harborline')).toBeDefined();
    expect(within(crumbs).getByText('Workflows')).toBeDefined();
    expect(within(crumbs).getByText('Saved steps')).toBeDefined();

    goUp({});

    expect(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT)).toBeDefined();
  });

  it('opens the workspace page from the first crumb', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_PLACE as never });
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT));

    fireEvent.click(within(trail()).getByText('Harborline'));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: null,
      section: null,
    });
  });
});

describe('every address that opens workflows', () => {
  it('sends the Workflows destination, the changelog and Search or run to the tab', () => {
    expect(destinationStudioOf({ id: 'workflows', state: {} as never })).toEqual(WORKFLOWS_PLACE);
    expect(resolveChangelogScreenOverlay({ screen: 'workflows' })).toEqual(WORKFLOWS_PLACE);
    expect(resolveChangelogScreenOverlay({ screen: 'workflows/steps' })).toEqual(WORKFLOWS_PLACE);

    openWorkflowsPage();

    expect(useAppStore.getState().appStudio).toEqual(WORKFLOWS_PLACE);
  });

  it('opens a focused workflow inside the tab', async () => {
    useAppStore.getState().setWorkflowStudioFocus({ workflowId: WORKFLOW_ID });
    openWorkflowsPage();
    render(<Harness />);

    expect(
      within(await screen.findByRole('navigation', {}, WAIT)).getByText('Fix a bug'),
    ).toBeDefined();
  });

  it('lands the old Run defaults address on Rules, Initiative', () => {
    useAppStore.getState().navigate({
      studio: { kind: 'workspace', tab: 'rules', section: 'initiative' },
    });
    render(<Harness />);

    expect(screen.getByRole('tab', { name: 'Rules' }).getAttribute('aria-selected')).toBe('true');
  });
});
