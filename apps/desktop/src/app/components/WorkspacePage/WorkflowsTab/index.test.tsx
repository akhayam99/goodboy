// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../../store/storyHarness')).repoModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { TEST_NOW } from '@goodboy/types/testing';
import {
  brandId,
  type StepId,
  type Workflow,
  type WorkflowId,
  type WorkspaceId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  StudioFrameContext,
  type StudioFrameHandle,
} from '../../../../shared/components/StudioShell/studioFrameContext';
import { goUp } from '../../../../shared/keyboard/goUp';
import { destinationStudioOf } from '../../../../store/slices/navigation/destinationStudioOf';
import { resolveChangelogScreenOverlay } from '../../../../features/changelog/resolveChangelogScreenOverlay';
import { WORKFLOWS_TAB_PLACE } from '../../../../features/workflows/workflowsPlace';
import { openWorkflowsPage } from '../../../../features/settings/openWorkflowsPage';
import { WorkspacePage } from '../index';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const WORKFLOW_ID = brandId<WorkflowId>({ value: 'workflow-fix-a-bug' });
const WAIT = { timeout: 5_000 };

const workspace = buildStoryWorkspace({ id: WORKSPACE_ID, name: 'Harborline', slug: 'harborline' });

const FIX_A_BUG: Workflow = {
  id: WORKFLOW_ID,
  workspaceId: WORKSPACE_ID,
  name: 'Fix a bug',
  description: '',
  steps: [
    {
      id: brandId<StepId>({ value: 'step-1' }),
      workflowId: WORKFLOW_ID,
      role: 'planner',
      ordinal: 0,
      name: 'Plan',
      promptPrefix: 'Write the plan',
    },
  ],
  isPreset: true,
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
};

let useAppStore: StoryStore;

const FRAME: StudioFrameHandle = {
  setDrawer: null,
  setChrome: () => undefined,
  requestClose: () => undefined,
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
          row={null}
          flow={null}
          onClose={() => undefined}
        />
      </StudioFrameContext>
    </ToastProvider>
  );
};

const backButton = () => screen.getByRole('button', { name: 'Back to Workflows' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    permission_rule_list: () => [],
    permission_audit_list: () => [],
    folder_git_probe: () => null,
    budget_rule_list: () => [],
    budget_alerts_list: () => [],
  });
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

afterEach(cleanup);

describe('the Workflows tab', () => {
  it('sits between Projects and Rules, and lists the workflows with Saved steps', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_TAB_PLACE });
    render(<Harness />);

    expect(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT)).toBeDefined();
    const tabs = within(screen.getByRole('tablist', { name: 'Workspace sections' }))
      .getAllByRole('tab')
      .map((tab) => tab.textContent);
    expect(tabs).toEqual(['Overview', 'Projects', 'Workflows', 'Rules', 'Models']);
    expect(screen.getByRole('tab', { name: 'Workflows' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.queryByRole('tab', { name: 'Run defaults' })).toBeNull();
    screen.getByRole('button', { name: 'Open saved steps' });
  });

  it('keeps New workflow as the only filled button of the tab', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_TAB_PLACE });
    const { container } = render(<Harness />);
    await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT);

    const filled = Array.from(container.querySelectorAll('button[data-variant="primary"]')).map(
      (button) => button.textContent,
    );
    expect(filled).toEqual(['New workflow']);
  });

  it('opens a workflow under the tab with one back button that says Workflows', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_TAB_PLACE });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT));

    expect(backButton().textContent).toBe('Back to Workflows');
    expect(document.querySelectorAll('[data-slot="back"]')).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Workflow name' })).toHaveProperty(
      'value',
      'Fix a bug',
    );
    expect(screen.queryByRole('tablist', { name: 'Workspace sections' })).toBeNull();
  });

  it('goes up one step on Esc, from the workflow to the list', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_TAB_PLACE });
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT));
    await screen.findByRole('button', { name: 'Back to Workflows' }, WAIT);

    goUp({});

    expect(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT)).toBeDefined();
    screen.getByRole('tablist', { name: 'Workspace sections' });
  });

  it('opens Saved steps under the tab with the same back button and goes back on Esc', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_TAB_PLACE });
    render(<Harness />);

    fireEvent.click(await screen.findByRole('button', { name: 'Open saved steps' }, WAIT));

    expect(backButton().textContent).toBe('Back to Workflows');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Saved steps');

    goUp({});

    expect(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT)).toBeDefined();
  });

  it('returns to the list from the back button', async () => {
    useAppStore.getState().navigate({ studio: WORKFLOWS_TAB_PLACE });
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT));

    fireEvent.click(backButton());

    expect(await screen.findByRole('button', { name: 'Open Fix a bug' }, WAIT)).toBeDefined();
    screen.getByRole('tablist', { name: 'Workspace sections' });
  });
});

describe('every address that opens workflows', () => {
  it('sends the Workflows destination, the changelog and Search or run to the tab', () => {
    expect(destinationStudioOf({ id: 'workflows', state: useAppStore.getState() })).toEqual(
      WORKFLOWS_TAB_PLACE,
    );
    expect(resolveChangelogScreenOverlay({ screen: 'workflows' })).toEqual(WORKFLOWS_TAB_PLACE);
    expect(resolveChangelogScreenOverlay({ screen: 'workflows/steps' })).toEqual(
      WORKFLOWS_TAB_PLACE,
    );

    openWorkflowsPage();

    expect(useAppStore.getState().appStudio).toEqual(WORKFLOWS_TAB_PLACE);
  });

  it('opens a focused workflow inside the tab', async () => {
    useAppStore.getState().setWorkflowStudioFocus({ workflowId: WORKFLOW_ID });
    openWorkflowsPage();
    render(<Harness />);

    expect(await screen.findByRole('textbox', { name: 'Workflow name' }, WAIT)).toHaveProperty(
      'value',
      'Fix a bug',
    );
  });

  it('lands the old Run defaults address on Rules, Initiative', () => {
    useAppStore.getState().navigate({
      studio: { kind: 'workspace', tab: 'rules', section: 'initiative' },
    });
    render(<Harness />);

    expect(screen.getByRole('tab', { name: 'Rules' }).getAttribute('aria-selected')).toBe('true');
  });
});
