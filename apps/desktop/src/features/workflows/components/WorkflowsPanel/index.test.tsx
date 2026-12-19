// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const { invokeMock, state } = vi.hoisted(() => ({
  invokeMock: vi.fn(async (_cmd: string, _args?: unknown): Promise<unknown> => undefined),
  state: {
    bugReportDraft: { issueType: 'bug', title: '', description: '' },
    phaseTemplates: {} as Record<string, ReadonlyArray<unknown>>,
    stepLibrary: {} as Record<string, ReadonlyArray<unknown>>,
    providers: [] as ReadonlyArray<unknown>,
    projects: [] as ReadonlyArray<unknown>,
    workspaces: [] as ReadonlyArray<unknown>,
    workspaceOverrides: {} as Record<string, unknown>,
    cliRequirements: [] as ReadonlyArray<unknown>,
    workflowStudioDrafts: {} as Record<string, unknown>,
    workflowGenerations: {} as Record<string, unknown>,
    workflowStudioFocus: null as string | null,
    workflowStudioView: 'workflows' as const,
    setWorkflowStudioView: vi.fn() as ReturnType<typeof vi.fn>,
    setWorkflowStudioFocus: vi.fn() as ReturnType<typeof vi.fn>,
    loadPhaseTemplates: vi.fn(async () => undefined),
    loadStepLibrary: vi.fn(async () => undefined),
    copyWorkflowsFromWorkspaces: vi.fn(async (_input: unknown): Promise<unknown> => undefined),
    savePhaseTemplate: vi.fn(async (_input: unknown): Promise<unknown> => undefined),
    deleteWorkflow: vi.fn(async () => undefined),
    resetWorkflows: vi.fn(async () => undefined),
    setWorkflowStudioDraft: vi.fn(),
    clearWorkflowStudioDraft: vi.fn(),
    startWorkflowGeneration: vi.fn(async (_input: unknown) => true),
    consumeWorkflowGeneration: vi.fn(),
    restoreWorkflowSnapshot: vi.fn(async (_input: unknown) => true),
    saveStepDef: vi.fn(
      async (_args: unknown, _workspaceId: unknown): Promise<unknown> => undefined,
    ),
    deleteStepDef: vi.fn(async (_id: unknown, _workspaceId: unknown) => undefined),
    workflowRunHistory: Object.fromEntries<unknown>([]),
    loadWorkflowRunHistory: vi.fn(async (_input: unknown) => undefined),
    navigate: vi.fn(),
    patchSessionDraft: vi.fn(),
    openSessionDraft: vi.fn(),
  },
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }));

const removed = vi.hoisted(() => ({ ids: new Set<string>() as ReadonlySet<string> }));

vi.mock('../../hooks/useRemovedBuiltins', () => ({
  useRemovedBuiltins: () => removed.ids,
}));

vi.mock('@goodboy/core/workflows', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@goodboy/core/workflows')>();
  return { ...actual, formatWorkflowFromNL: vi.fn(async () => null) };
});

vi.mock('../../../../store', () => ({
  EMPTY_ARRAY: [] as readonly never[],
  useAppStore: Object.assign(<T,>(selector: (s: typeof state) => T) => selector(state), {
    getState: () => state,
    subscribe: () => () => undefined,
  }),
}));

import { ToastProvider } from '../../../../shared/components/Toast';
import { WorkflowsPanel } from './index';

const FRAME = {
  title: 'Harborline',
  tabs: null,
  guide: null,
  workspaceName: 'Harborline',
  onOpenWorkspace: () => undefined,
};
import { spokenStatuses } from '../../../../__tests__/helpers/spokenStatuses';

const renderPanel = () =>
  render(
    <ToastProvider>
      <WorkflowsPanel workspaceId={'ws-1' as never} frame={FRAME} />
    </ToastProvider>,
  );

beforeEach(() => {
  state.phaseTemplates = {};
  state.stepLibrary = {};
  state.providers = [];
  state.projects = [];
  state.workspaces = [];
  state.workspaceOverrides = {};
  state.workflowStudioDrafts = {};
  state.workflowGenerations = {};
  state.workflowStudioFocus = null;
  state.setWorkflowStudioFocus = vi.fn(({ workflowId }: { workflowId: string | null }) => {
    state.workflowStudioFocus = workflowId;
  });
  state.loadPhaseTemplates = vi.fn(async () => undefined);
  state.loadStepLibrary = vi.fn(async () => undefined);
  state.copyWorkflowsFromWorkspaces = vi.fn(async (_input: unknown): Promise<unknown> => undefined);
  state.savePhaseTemplate = vi.fn(async (_input: unknown): Promise<unknown> => undefined);
  state.deleteWorkflow = vi.fn(async () => undefined);
  state.resetWorkflows = vi.fn(async () => undefined);
  state.setWorkflowStudioDraft = vi.fn();
  state.clearWorkflowStudioDraft = vi.fn();
  state.startWorkflowGeneration = vi.fn(async (_input: unknown) => true);
  state.consumeWorkflowGeneration = vi.fn();
  state.restoreWorkflowSnapshot = vi.fn(async (_input: unknown) => true);
  state.saveStepDef = vi.fn(async (args: unknown, _workspaceId: unknown): Promise<unknown> => ({
    workspaceId: 'ws-1',
    promptPrefix: '',
    createdAt: '2026-09-25T12:00:00.000Z',
    updatedAt: '2026-09-25T12:00:00.000Z',
    id: 'lib-new',
    ...(args as Record<string, unknown>),
  }));
  state.deleteStepDef = vi.fn(async (_id: unknown, _workspaceId: unknown) => undefined);
  invokeMock.mockReset();
  invokeMock.mockResolvedValue(undefined);
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

const makeWorkflow = (overrides: Record<string, unknown> = {}) => ({
  id: 'wf-1',
  workspaceId: 'ws-1',
  name: 'My workflow',
  description: '',
  steps: [
    {
      id: 'step-1',
      role: 'planner',
      ordinal: 0,
      name: 'Plan',
      promptPrefix: 'Write the plan',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    },
  ],
  isPreset: true,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  ...overrides,
});

const draftStep = (overrides: Record<string, unknown> = {}) => ({
  key: 'draft-step',
  sourceStepId: 'step-1',
  libraryStepId: null,
  role: 'planner',
  name: 'Plan',
  prompt: 'Write the plan',
  expectedOutput: '',
  provider: '',
  model: '',
  effort: 'medium',
  verbosity: 'normal',
  size: null,
  ...overrides,
});

const draftForm = (overrides: Record<string, unknown> = {}) => ({
  name: '',
  description: '',
  goal: '',
  entryCheck: '',
  stopRule: '',
  thenSuggestId: null,
  isOrderKept: false,
  steps: [],
  origin: 'custom',
  isPreset: true,
  ...overrides,
});

const connectProvider = () => {
  state.providers = [{ id: 'anthropic', connection: 'connected' }];
};

const openWorkflow = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `Open ${name}` }));
};

const openMenuItem = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Workflow actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
};

describe('WorkflowsPanel home', () => {
  it('shows one primary and one import in the header, and no menu of one', () => {
    renderPanel();
    screen.getByRole('button', { name: /new workflow/i });
    expect(screen.getByRole('button', { name: 'Import' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Workflow actions' })).toBeNull();
    expect(screen.getByText(/no workflows yet/i)).toBeDefined();
  });

  it('loads phase templates and step library on mount', () => {
    renderPanel();
    expect(state.loadPhaseTemplates).toHaveBeenCalledWith('ws-1');
    expect(state.loadStepLibrary).toHaveBeenCalledWith('ws-1');
  });

  it('lists presets and hides deleted and unsaved workflows', () => {
    state.phaseTemplates = {
      'ws-1': [
        makeWorkflow({ name: 'Visible workflow' }),
        makeWorkflow({ id: 'wf-2', name: 'Deleted workflow', deletedAt: '2024-06-01T00:00:00Z' }),
        makeWorkflow({ id: 'wf-3', name: 'Draft workflow', isPreset: false }),
      ],
    };
    renderPanel();
    expect(screen.getByRole('button', { name: 'Open Visible workflow' })).toBeDefined();
    expect(screen.queryByText('Deleted workflow')).toBeNull();
    expect(screen.queryByText('Draft workflow')).toBeNull();
  });

  it('keeps the restore button off in a workspace that never had the built-ins', () => {
    removed.ids = new Set();
    renderPanel();
    expect(screen.queryByRole('button', { name: 'More workflow actions' })).toBeNull();
  });
});

describe('WorkflowsPanel restore and discard popovers', () => {
  it('asks in a popover before it restores the built-in workflows', async () => {
    removed.ids = new Set(['wf_seed_refactor-example_ws-1']);
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'More workflow actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Restore built-in workflows\u2026' }));

    const dialog = screen.getByRole('dialog', { name: 'Restore built-in workflows?' });
    expect(dialog.closest('[data-dropdown-portal]')).not.toBeNull();
    expect(state.copyWorkflowsFromWorkspaces).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('discards a new workflow with typed content at once and offers Undo that restores the draft', async () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /new workflow/i }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name' }), {
      target: { value: 'Fix a flaky test' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(state.savePhaseTemplate).not.toHaveBeenCalled();
    screen.getByRole('button', { name: /new workflow/i });
    expect(await screen.findByText('Discarded New workflow')).toBeDefined();
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    expect(await screen.findByRole('textbox', { name: 'Workflow name' })).toHaveProperty(
      'value',
      'Fix a flaky test',
    );
  });

  it('discards an empty new workflow without a toast', () => {
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /new workflow/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

    screen.getByRole('button', { name: /new workflow/i });
    expect(screen.queryByText('Discarded New workflow')).toBeNull();
  });
});

describe('WorkflowsPanel editor', () => {
  it('opens a workflow in the editor and goes back with the breadcrumb', () => {
    state.phaseTemplates = {
      'ws-1': [makeWorkflow({ name: 'Plan and build', description: 'Plan, then build it' })],
    };
    renderPanel();
    openWorkflow('Plan and build');

    const name = screen.getByRole('textbox', { name: 'Workflow name' }) as HTMLTextAreaElement;
    expect(name.value).toBe('Plan and build');
    screen.getByRole('button', { name: 'Step 1: Plan' });
    screen.getByRole('button', { name: /Redraft steps/ });

    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByRole('button', {
        name: 'Workflows',
      }),
    );
    expect(screen.getByRole('button', { name: 'Open Plan and build' })).toBeDefined();
  });

  it('keeps the breadcrumb back pinned and steps the name aside while you read', () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    renderPanel();
    openWorkflow('Plan and build');

    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    const name = screen.getByRole('textbox', { name: 'Workflow name' });
    const step = screen.getByRole('button', { name: 'Step 1: Plan' });
    expect(breadcrumb.closest('[data-slot="reveal-pinned"]')).not.toBeNull();
    expect(name.closest('[data-slot="reveal-header"]')).not.toBeNull();
    expect(step.closest('[data-page-scroller]')).not.toBeNull();
  });

  it('opens the workflow a search hit points at, then forgets it', () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    state.workflowStudioFocus = 'wf-1';
    renderPanel();

    const name = screen.getByRole('textbox', { name: 'Workflow name' }) as HTMLTextAreaElement;
    expect(name.value).toBe('Plan and build');
    expect(state.setWorkflowStudioFocus).toHaveBeenCalledWith({ workflowId: null });
  });

  it('starts a new workflow on an empty plan with Draft steps', async () => {
    connectProvider();
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /new workflow/i }));

    expect(screen.queryByRole('button', { name: /Draft steps/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add step' })).toBeDefined();

    fireEvent.change(screen.getByLabelText('Use it when'), {
      target: { value: 'Replay settled batches behind a dry run flag' },
    });
    fireEvent.change(screen.getByLabelText('First, check'), {
      target: { value: 'Confirm the flag exists' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Draft steps/ }));

    await waitFor(() => expect(state.startWorkflowGeneration).toHaveBeenCalledOnce());
    expect(state.startWorkflowGeneration.mock.calls[0]?.[0]).toMatchObject({
      workspaceId: 'ws-1',
      description: 'Replay settled batches behind a dry run flag. Confirm the flag exists',
      workflow: null,
      isDraftOnly: true,
    });
    expect(state.savePhaseTemplate).not.toHaveBeenCalled();
  });

  it('draws a new workflow with a visible Discard and no menu of one', () => {
    connectProvider();
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: /new workflow/i }));

    expect(screen.getByRole('button', { name: 'Discard' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Workflow actions' })).toBeNull();
  });

  it('redrafts existing steps at once without a confirm', async () => {
    connectProvider();
    const original = makeWorkflow({
      name: 'Plan and build',
      description: 'Ship the ledger export',
    });
    state.phaseTemplates = { 'ws-1': [original] };
    renderPanel();
    openWorkflow('Plan and build');

    fireEvent.click(screen.getByRole('button', { name: /Redraft steps/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Redraft these steps from the goal?' })).toBeNull();

    await waitFor(() => expect(state.startWorkflowGeneration).toHaveBeenCalledOnce());
    expect(state.startWorkflowGeneration.mock.calls[0]?.[0]).toMatchObject({
      description: 'Ship the ledger export',
      workflow: original,
    });
  });

  it('opens a redrafted workflow and offers an undo back to the previous steps', async () => {
    const previous = makeWorkflow({ name: 'Plan and build' });
    const redrafted = makeWorkflow({
      name: 'Plan and build',
      steps: [
        {
          id: 'step-new',
          role: 'implementer',
          ordinal: 0,
          name: 'Implement',
          promptPrefix: 'Write it',
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
      ],
    });
    state.phaseTemplates = { 'ws-1': [redrafted] };
    state.workflowGenerations = {
      'ws-1': {
        status: 'complete',
        workspaceId: 'ws-1',
        workflowId: 'wf-1',
        notificationId: 'note-1',
        undoSnapshot: previous,
      },
    };
    renderPanel();

    expect(await screen.findByRole('button', { name: 'Step 1: Implement' })).toBeDefined();
    expect(state.consumeWorkflowGeneration).toHaveBeenCalledWith({ workspaceId: 'ws-1' });
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(state.restoreWorkflowSnapshot).toHaveBeenCalledWith({
        workspaceId: 'ws-1',
        snapshot: previous,
      }),
    );
  });

  it('adds a blank step at the tip and opens its editor', () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    renderPanel();
    openWorkflow('Plan and build');

    fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
    fireEvent.click(screen.getByRole('option', { name: /Blank step/ }));

    expect(screen.getByRole('button', { name: 'Step 2: Generalist' })).toBeDefined();
    expect(screen.getByLabelText('Title')).toBeDefined();
  });

  it('reads the steps top down and reorders them with the grip arrows', () => {
    const second = {
      id: 'step-2',
      role: 'implementer',
      ordinal: 1,
      name: 'Build',
      promptPrefix: 'Write it',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };
    const base = makeWorkflow({ name: 'Plan and build' });
    state.phaseTemplates = { 'ws-1': [{ ...base, steps: [...base.steps, second] }] };
    renderPanel();
    openWorkflow('Plan and build');

    const names = () =>
      screen
        .getAllByRole('button', { name: /^Step \d+: / })
        .map((toggle) => toggle.getAttribute('aria-label'));
    expect(names()).toEqual(['Step 1: Plan', 'Step 2: Build']);

    fireEvent.keyDown(screen.getByRole('button', { name: /^Reorder step 1/ }), { key: 'ArrowUp' });
    expect(names()).toEqual(['Step 1: Plan', 'Step 2: Build']);

    fireEvent.keyDown(screen.getByRole('button', { name: /^Reorder step 1/ }), {
      key: 'ArrowDown',
    });
    expect(names()).toEqual(['Step 1: Build', 'Step 2: Plan']);

    fireEvent.keyDown(screen.getByRole('button', { name: /^Reorder step 2/ }), { key: 'ArrowUp' });
    expect(names()).toEqual(['Step 1: Plan', 'Step 2: Build']);
  });

  it('scrolls the new row into view when a step is added at the end', () => {
    const original = Element.prototype.scrollIntoView;
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    renderPanel();
    openWorkflow('Plan and build');

    fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
    fireEvent.click(screen.getByRole('option', { name: /Blank step/ }));

    Element.prototype.scrollIntoView = original;
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('fills a new workflow from the one duplicated and writes nothing until Create', async () => {
    const original = makeWorkflow({
      name: 'Plan and build',
      description: 'The task needs a plan first',
      entryCheck: 'Restate the outcome',
      stopRule: 'The ask is unclear',
      isOrderKept: true,
    });
    state.phaseTemplates = { 'ws-1': [original] };
    state.savePhaseTemplate = vi.fn(async (input: unknown) => ({
      ...original,
      ...(input as Record<string, unknown>),
      id: 'wf-copy',
    }));
    vi.useFakeTimers();
    renderPanel();
    openWorkflow('Plan and build');
    openMenuItem('Duplicate workflow');

    expect(screen.getByRole('textbox', { name: 'Workflow name' })).toHaveProperty(
      'value',
      'Plan and build copy',
    );
    expect(screen.getByLabelText('First, check')).toHaveProperty('value', 'Restate the outcome');
    screen.getByRole('button', { name: 'Step 1: Plan' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(state.savePhaseTemplate).not.toHaveBeenCalled();
    vi.useRealTimers();

    fireEvent.click(screen.getByRole('button', { name: 'Create workflow' }));

    await waitFor(() => expect(state.savePhaseTemplate).toHaveBeenCalledOnce());
    const input = state.savePhaseTemplate.mock.calls[0]?.[0];
    expect(input).not.toHaveProperty('id');
    expect(input).toMatchObject({
      name: 'Plan and build copy',
      isPreset: true,
      origin: 'custom',
      entryCheck: 'Restate the outcome',
      stopRule: 'The ask is unclear',
      isOrderKept: true,
    });
  });

  it('duplicates from a list row into the same form', () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Plan and build' }));

    screen.getByRole('heading', { name: 'New workflow' });
    expect(screen.getByRole('textbox', { name: 'Workflow name' })).toHaveProperty(
      'value',
      'Plan and build copy',
    );
    expect(state.savePhaseTemplate).not.toHaveBeenCalled();
  });

  it('undoes changes since the workflow was opened', () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    renderPanel();
    openWorkflow('Plan and build');
    fireEvent.click(screen.getByRole('button', { name: 'Workflow actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Undo changes' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Workflow actions' }));

    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name' }), {
      target: { value: 'Plan, build, review' },
    });
    openMenuItem('Undo changes');

    const name = screen.getByRole('textbox', { name: 'Workflow name' }) as HTMLTextAreaElement;
    expect(name.value).toBe('Plan and build');
  });

  it('deletes a workflow at once and offers Undo that restores it', async () => {
    const workflow = makeWorkflow({ name: 'Plan and build' });
    state.phaseTemplates = { 'ws-1': [workflow] };
    renderPanel();
    openWorkflow('Plan and build');
    openMenuItem('Delete');

    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(state.deleteWorkflow).toHaveBeenCalledWith('wf-1', 'ws-1'));
    expect(await screen.findByRole('button', { name: 'Open Plan and build' })).toBeDefined();
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(state.restoreWorkflowSnapshot).toHaveBeenCalledWith({
        workspaceId: 'ws-1',
        snapshot: workflow,
      }),
    );
  });

  it('flushes a restored draft with unsaved edits without a further edit', async () => {
    const original = makeWorkflow({ name: 'Plan and build' });
    state.phaseTemplates = { 'ws-1': [original] };
    state.workflowStudioDrafts = {
      'ws-1': {
        workflowId: 'wf-1',
        form: draftForm({ name: 'Plan and build, revised', steps: [draftStep()] }),
      },
    };
    state.savePhaseTemplate = vi.fn(async (input: unknown) => ({
      ...original,
      ...(input as Record<string, unknown>),
    }));
    renderPanel();

    const name = screen.getByRole('textbox', { name: 'Workflow name' }) as HTMLTextAreaElement;
    expect(name.value).toBe('Plan and build, revised');
    await waitFor(() => expect(state.savePhaseTemplate).toHaveBeenCalledOnce(), {
      timeout: 2_000,
    });
    expect(state.savePhaseTemplate.mock.calls[0]?.[0]).toMatchObject({
      name: 'Plan and build, revised',
    });
  });

  it('never reports saved while an autosave write is outstanding', async () => {
    let finishSave: (workflow: unknown) => void = vi.fn();
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    state.savePhaseTemplate = vi.fn(
      async () =>
        await new Promise<unknown>((resolve) => {
          finishSave = resolve;
        }),
    );
    renderPanel();
    openWorkflow('Plan and build');
    expect(spokenStatuses()).toEqual(['Saved']);

    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name' }), {
      target: { value: 'Plan, build, review' },
    });

    await waitFor(() => expect(state.savePhaseTemplate).toHaveBeenCalledOnce(), { timeout: 2_000 });
    expect(spokenStatuses()).toEqual(['Saving']);
    finishSave(makeWorkflow({ name: 'Plan, build, review' }));
    await waitFor(() => expect(spokenStatuses()).toEqual(['Saved']));
  });

  it('keeps an autosave failure visible in the editor', async () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    state.savePhaseTemplate = vi.fn(async () => {
      throw new Error('disk is read-only');
    });
    renderPanel();
    openWorkflow('Plan and build');
    fireEvent.change(screen.getByRole('textbox', { name: 'Workflow name' }), {
      target: { value: 'Plan, build, review' },
    });

    const alert = await screen.findByRole('alert', {}, { timeout: 2_000 });
    expect(alert.textContent).toContain('disk is read-only');
  });

  it('refuses to save a named workflow without steps', async () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    state.workflowStudioDrafts = {
      'ws-1': {
        workflowId: 'wf-1',
        form: draftForm({ name: 'Plan and build, emptied' }),
      },
    };
    renderPanel();

    const alert = await screen.findByRole('alert', {}, { timeout: 2_000 });
    expect(alert.textContent).toContain('Add at least one step');
    expect(state.savePhaseTemplate).not.toHaveBeenCalled();
  });
});

describe('WorkflowsPanel import', () => {
  const sourceRow = (overrides: Record<string, unknown> = {}) =>
    makeWorkflow({ deletedAt: null, origin: 'custom', ...overrides });

  const rowsByWorkspace: Record<string, ReadonlyArray<unknown> | Error> = {};

  const openImport = () => {
    invokeMock.mockImplementation(async (_cmd: string, args?: unknown) => {
      const workspaceId = (args as { workspaceId: string }).workspaceId;
      const rows = rowsByWorkspace[workspaceId] ?? [];
      if (rows instanceof Error) {
        throw rows;
      }
      return rows;
    });
    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'More workflow actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Import workflows\u2026' }));
    return screen.getByRole('dialog', { name: 'Import workflows' });
  };

  beforeEach(() => {
    for (const key of Object.keys(rowsByWorkspace)) {
      delete rowsByWorkspace[key];
    }
    state.workspaces = [
      { id: 'ws-1', name: 'Harborline' },
      { id: 'ws-north', name: 'Northwind' },
      { id: 'ws-acme', name: 'Acme' },
      { id: 'ws-cascadia', name: 'Cascadia' },
    ];
    state.projects = [
      { id: 'p-1', workspaceId: 'ws-north', name: 'ledger-core' },
      { id: 'p-2', workspaceId: 'ws-north', name: 'notify-relay' },
      { id: 'p-3', workspaceId: 'ws-acme', name: 'payments-api' },
    ];
  });

  it('says so when there is no other workspace', () => {
    state.workspaces = [{ id: 'ws-1', name: 'Harborline' }];
    const dialog = openImport();
    expect(within(dialog).getByText('Nothing to import')).toBeDefined();
  });

  it('groups importable workflows per workspace and flags a name already used here', async () => {
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Settlement replay' })] };
    rowsByWorkspace['ws-north'] = [
      sourceRow({ id: 'wf-n1', name: 'Settlement replay' }),
      sourceRow({ id: 'wf-n2', name: 'Ledger migration' }),
      sourceRow({ id: 'wf-n3', name: 'Refactor', origin: 'library' }),
    ];
    rowsByWorkspace['ws-acme'] = [sourceRow({ id: 'wf-a1', name: 'Hotfix lane' })];
    rowsByWorkspace['ws-cascadia'] = [];
    const dialog = openImport();

    const northwind = await within(dialog).findByRole('region', { name: 'Northwind' });
    await waitFor(() => expect(within(northwind).getByText('Name taken')).toBeDefined());
    expect(northwind.textContent).toContain('ledger-core, notify-relay');
    expect(within(northwind).queryByText('Refactor')).toBeNull();
    await within(dialog).findByRole('region', { name: 'Acme' });
    await waitFor(() =>
      expect(within(dialog).queryByRole('region', { name: 'Cascadia' })).toBeNull(),
    );
    expect(within(dialog).getByText('3 workflows in 2 workspaces')).toBeDefined();
  });

  it('imports every checked workflow in one go and closes', async () => {
    rowsByWorkspace['ws-north'] = [
      sourceRow({ id: 'wf-n1', name: 'Settlement replay' }),
      sourceRow({ id: 'wf-n2', name: 'Ledger migration' }),
    ];
    state.copyWorkflowsFromWorkspaces = vi.fn(async () => []);
    const dialog = openImport();

    fireEvent.click(await within(dialog).findByRole('checkbox', { name: 'Settlement replay' }));
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Ledger migration' }));
    expect(within(dialog).getByText('2 selected from Northwind')).toBeDefined();
    const importButton = within(dialog).getByRole('button', { name: 'Import 2' });
    expect(importButton.closest('[data-slot="form-actions"]')).not.toBeNull();
    expect(importButton.closest('footer')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Clear' }).parentElement).toBe(
      importButton.parentElement,
    );
    fireEvent.click(importButton);

    await waitFor(() => expect(state.copyWorkflowsFromWorkspaces).toHaveBeenCalledOnce());
    const input = state.copyWorkflowsFromWorkspaces.mock.calls[0]?.[0] as {
      picks: ReadonlyArray<{ workflow: { id: string }; sourceWorkspaceName: string }>;
      targetWorkspaceId: string;
    };
    expect(input.targetWorkspaceId).toBe('ws-1');
    expect(input.picks.map((pick) => [pick.workflow.id, pick.sourceWorkspaceName])).toEqual([
      ['wf-n1', 'Northwind'],
      ['wf-n2', 'Northwind'],
    ]);
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Import workflows' })).toBeNull(),
    );
    expect(screen.queryByText('Imported 2 workflows from Northwind')).toBeNull();
  });

  it('filters the list with the search field', async () => {
    rowsByWorkspace['ws-north'] = [
      sourceRow({ id: 'wf-n1', name: 'Settlement replay' }),
      sourceRow({ id: 'wf-n2', name: 'Ledger migration' }),
    ];
    const dialog = openImport();
    await within(dialog).findByRole('checkbox', { name: 'Ledger migration' });

    fireEvent.change(within(dialog).getByPlaceholderText('Search workflows'), {
      target: { value: 'ledger' },
    });

    expect(within(dialog).queryByRole('checkbox', { name: 'Settlement replay' })).toBeNull();
    expect(within(dialog).getByRole('checkbox', { name: 'Ledger migration' })).toBeDefined();
  });

  it('keeps a workspace that failed to load visible with its error', async () => {
    rowsByWorkspace['ws-north'] = new Error('source database unavailable');
    const dialog = openImport();

    const northwind = await within(dialog).findByRole('region', { name: 'Northwind' });
    await waitFor(() => expect(northwind.textContent).toContain('source database unavailable'));
  });
});

const savedStep = (overrides: Record<string, unknown> = {}) => ({
  id: 'lib-replay',
  workspaceId: 'ws-1',
  role: 'tester',
  name: 'Dry run replay',
  promptPrefix: 'Replay settled batches with the dry run flag on.',
  baseStepId: 'seed_tester',
  createdAt: '2026-09-25T12:00:00.000Z',
  updatedAt: '2026-09-25T12:00:00.000Z',
  ...overrides,
});

const openSavedSteps = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Open saved steps' }));
};

describe('WorkflowsPanel saved steps', () => {
  it('lists the built-in steps and the steps this workspace saved', () => {
    state.stepLibrary = { 'ws-1': [savedStep()] };
    renderPanel();
    openSavedSteps();

    const builtin = screen.getByRole('region', { name: 'Built in' });
    expect(within(builtin).getAllByRole('button')).toHaveLength(7);
    expect(within(builtin).queryByText('Resolve comments')).toBeNull();
    const workspace = screen.getByRole('region', { name: 'This workspace' });
    expect(within(workspace).getByText(/Based on Test/)).toBeDefined();
  });

  it('keeps a built-in step read only and saves a copy based on it', async () => {
    renderPanel();
    openSavedSteps();

    fireEvent.click(screen.getByRole('button', { name: 'Open Scout' }));
    expect((screen.getByLabelText('Title') as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save a copy' }));

    await waitFor(() => expect(state.saveStepDef).toHaveBeenCalledOnce());
    expect(state.saveStepDef.mock.calls[0]).toEqual([
      expect.objectContaining({
        workspaceId: 'ws-1',
        baseStepId: 'seed_scout',
        name: 'Scout copy',
        role: 'scout',
      }),
      'ws-1',
    ]);
    expect(state.saveStepDef.mock.calls[0]?.[0]).not.toHaveProperty('id');
  });

  it('updates a saved step in place once, however many fields change', async () => {
    state.stepLibrary = { 'ws-1': [savedStep()] };
    renderPanel();
    openSavedSteps();

    fireEvent.click(screen.getByRole('button', { name: 'Open Dry run replay' }));
    const title = screen.getByLabelText('Title');
    fireEvent.change(title, { target: { value: 'Replay' } });
    fireEvent.blur(title);
    fireEvent.change(title, { target: { value: 'Replay batches' } });
    fireEvent.blur(title);
    expect(state.saveStepDef).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => expect(state.saveStepDef).toHaveBeenCalledOnce());
    expect(state.saveStepDef.mock.calls[0]?.[0]).toMatchObject({
      id: 'lib-replay',
      name: 'Replay batches',
      baseStepId: 'seed_tester',
    });
  });

  it('does not save a saved step nobody changed', async () => {
    state.stepLibrary = { 'ws-1': [savedStep()] };
    renderPanel();
    openSavedSteps();

    fireEvent.click(screen.getByRole('button', { name: 'Open Dry run replay' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Close Dry run replay' })).toBeNull(),
    );
    expect(state.saveStepDef).not.toHaveBeenCalled();
  });

  it('removes a saved step at once and offers Undo that saves it back', async () => {
    state.stepLibrary = { 'ws-1': [savedStep()] };
    renderPanel();
    openSavedSteps();

    fireEvent.click(screen.getByRole('button', { name: 'Open Dry run replay' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(state.deleteStepDef).toHaveBeenCalledWith('lib-replay', 'ws-1'));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(state.saveStepDef).toHaveBeenCalledOnce());
    expect(state.saveStepDef.mock.calls[0]?.[0]).toMatchObject({
      id: 'lib-replay',
      workspaceId: 'ws-1',
      name: 'Dry run replay',
    });
  });

  it('asks for a name before it saves a new step', async () => {
    renderPanel();
    openSavedSteps();

    fireEvent.click(screen.getByRole('button', { name: 'New step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save step' }));
    expect(screen.getByRole('alert').textContent).toBe('Name the step first.');

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Changelog entry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save step' }));

    await waitFor(() => expect(state.saveStepDef).toHaveBeenCalledOnce());
    expect(state.saveStepDef.mock.calls[0]?.[0]).toMatchObject({
      workspaceId: 'ws-1',
      name: 'Changelog entry',
      role: 'custom',
    });
    expect(state.saveStepDef.mock.calls[0]?.[0]).not.toHaveProperty('id');
  });

  it('inserts a saved step from the add step menu in the editor', () => {
    state.stepLibrary = { 'ws-1': [savedStep()] };
    state.phaseTemplates = { 'ws-1': [makeWorkflow({ name: 'Plan and build' })] };
    renderPanel();
    openWorkflow('Plan and build');

    fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
    const menu = screen.getByRole('listbox', { name: 'Steps' });
    expect(within(menu).getByText('This workspace')).toBeDefined();
    fireEvent.click(within(menu).getByRole('option', { name: /Dry run replay/ }));

    expect(screen.getByRole('button', { name: 'Step 2: Dry run replay' })).toBeDefined();
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Dry run replay');
  });
});
