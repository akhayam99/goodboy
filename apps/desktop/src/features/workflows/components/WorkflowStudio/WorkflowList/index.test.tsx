// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WORKFLOW_LIBRARY } from '@goodboy/core/workflows';
import type { WorkflowRunHistoryRow } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type AgentRole,
  type Step,
  type StepId,
  type Workflow,
  type WorkflowId,
} from '@goodboy/types';
import { aRunHistoryRow } from '../../../testing/aRunHistoryRow';
import { WorkflowList } from './index';

afterEach(cleanup);

const step = (ordinal: number, role: string, name: string): Step => ({
  id: `step-${ordinal}-${name}` as StepId,
  workflowId: 'wf-1' as WorkflowId,
  role: role as AgentRole,
  ordinal,
  name,
  promptPrefix: '',
});

const workflow = (overrides: Partial<Workflow> = {}): Workflow =>
  ({
    id: 'wf-1',
    workspaceId: 'ws-1',
    name: 'Settlement replay',
    description: '',
    isPreset: true,
    origin: 'custom',
    steps: [step(0, 'scout', 'Map'), step(1, 'implementer', 'Fix')],
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  }) as Workflow;

const seeded = (overrides: Partial<Workflow> = {}): Workflow => {
  const entry = WORKFLOW_LIBRARY[0];
  if (entry === undefined) {
    throw new Error('the workflow library is empty');
  }
  return workflow({
    id: `wf_seed_${entry.slug}_ws-1` as Workflow['id'],
    name: entry.name,
    origin: 'library',
    steps: entry.steps.map((libraryStep, ordinal) => ({
      ...step(ordinal, libraryStep.role, libraryStep.name),
      promptPrefix: libraryStep.promptPrefix,
      expectedOutput: libraryStep.expectedOutput,
    })),
    ...overrides,
  });
};

type RunParams = {
  readonly id: string;
  readonly minutesAgo: number;
  readonly workflowId?: string;
};

const run = ({ id, minutesAgo, workflowId = 'wf-1' }: RunParams): WorkflowRunHistoryRow =>
  aRunHistoryRow({
    id,
    workflowId,
    createdAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    overrides: { stepCount: 2, startedSteps: 2, finishedSteps: 2, costUsd: 0.71 },
  });

type RenderOptions = {
  readonly removedBuiltinIds?: ReadonlySet<string>;
  readonly runs?: ReadonlyArray<WorkflowRunHistoryRow> | null;
};

const renderList = (
  workflows: ReadonlyArray<Workflow>,
  { removedBuiltinIds = new Set(), runs = [] }: RenderOptions = {},
) => {
  const onOpen = vi.fn();
  const onShowRuns = vi.fn();
  const onDuplicate = vi.fn();
  const onStart = vi.fn();
  render(
    <WorkflowList
      workflows={workflows}
      removedBuiltinIds={removedBuiltinIds}
      isRestoring={false}
      runs={runs}
      onOpen={onOpen}
      onShowRuns={onShowRuns}
      onStart={onStart}
      onDelete={vi.fn(async () => undefined)}
      onDuplicate={onDuplicate}
      onRestore={vi.fn(async () => undefined)}
    />,
  );
  return { onOpen, onShowRuns, onDuplicate, onStart };
};

describe('WorkflowList', () => {
  it('says when to use each workflow on its row', () => {
    renderList([workflow({ description: 'The task names a test that fails some of the time' })]);

    const row = screen.getByRole('button', { name: 'Open Settlement replay' });
    expect(row.textContent).toContain('The task names a test that fails some of the time');
  });

  it('starts a run of the workflow from a button on its row', () => {
    const { onStart, onOpen } = renderList([
      workflow(),
      workflow({ id: brandId<WorkflowId>({ value: 'wf-2' }), name: 'Ship a fix' }),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Start a run of Ship a fix' }));

    expect(onStart).toHaveBeenCalledOnce();
    expect(onStart.mock.calls[0]?.[0]).toMatchObject({ name: 'Ship a fix' });
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('offers Start a run, Duplicate and Delete on a row, and duplicates from there', () => {
    const { onDuplicate, onOpen } = renderList([workflow()]);

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Settlement replay' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Start a run',
      'Duplicate',
      'Delete',
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));

    expect(onDuplicate).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('shows a row per workflow with its step count, and the row opens the editor', () => {
    const { onOpen, onShowRuns } = renderList([workflow()]);
    const row = screen.getByRole('button', { name: 'Open Settlement replay' });
    expect(row.textContent).toContain('2 steps');
    expect(row.textContent).not.toContain('edited');
    fireEvent.click(row);
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onShowRuns).not.toHaveBeenCalled();
  });

  it('walks the rows with J and K and opens the one in focus with Enter', async () => {
    const { onOpen } = renderList([
      workflow(),
      workflow({ id: brandId<WorkflowId>({ value: 'wf-2' }), name: 'Ship a fix' }),
    ]);
    const user = userEvent.setup();

    await user.keyboard('j');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Open Settlement replay' }),
    );
    await user.keyboard('j');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open Ship a fix' }));
    await user.keyboard('k');
    await user.keyboard('{Enter}');

    expect(onOpen).toHaveBeenCalledOnce();
    expect(onOpen.mock.calls[0]?.[0]).toMatchObject({ name: 'Settlement replay' });
  });

  it('puts every row on one grid of named columns', () => {
    renderList([
      workflow(),
      workflow({ id: brandId<WorkflowId>({ value: 'wf-2' }), name: 'Ship a fix' }),
    ]);
    const grid = screen.getByRole('list', { name: 'Workflows' });
    expect(grid.getAttribute('style')).toContain('grid-template-columns');
    expect(within(grid).getAllByRole('listitem')).toHaveLength(2);
  });

  it('shows the last run and the run count of this workflow only, and opens its runs', () => {
    const { onOpen, onShowRuns } = renderList([workflow()], {
      runs: [
        run({ id: 'run-new', minutesAgo: 4 }),
        run({ id: 'run-old', minutesAgo: 90 }),
        run({ id: 'run-other', minutesAgo: 1, workflowId: 'wf-9' }),
      ],
    });
    const runs = screen.getByRole('button', {
      name: 'Runs of Settlement replay: last run 4m ago, 2 runs',
    });
    expect(runs.textContent).toBe('2 runs, last 4m ago');
    fireEvent.click(runs);
    expect(onShowRuns).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('says No runs on a workflow never run and still opens its runs', () => {
    const { onShowRuns } = renderList([workflow()], { runs: [] });
    const runs = screen.getByRole('button', { name: 'Runs of Settlement replay: none yet' });
    expect(runs.textContent).toBe('No runs yet');
    fireEvent.click(runs);
    expect(onShowRuns).toHaveBeenCalledOnce();
  });

  it('counts a Lead run that followed the workflow and names no old routing words', () => {
    const leadRun = aRunHistoryRow({
      id: 'tree-lead',
      workflowId: 'wf-1',
      createdAt: new Date(Date.now() - 2 * 60_000).toISOString(),
      overrides: { leadAgentId: brandId<AgentId>({ value: 'agent-lead' }) },
    });
    renderList([workflow()], { runs: [leadRun, run({ id: 'run-old', minutesAgo: 90 })] });

    screen.getByRole('button', { name: 'Runs of Settlement replay: last run 2m ago, 2 runs' });
    for (const word of ['Balanced', 'In order', 'most room', 'Send new steps to']) {
      expect(document.body.textContent).not.toContain(word);
    }
  });

  it('draws no runs link while the runs load', () => {
    renderList([workflow()], { runs: null });
    expect(screen.queryByRole('button', { name: /^Runs of Settlement replay/ })).toBeNull();
  });

  it('marks a built-in workflow and says when it was edited', () => {
    const entry = WORKFLOW_LIBRARY[0];
    renderList([
      seeded(),
      seeded({ id: `wf_seed_${entry?.slug}_ws-2` as Workflow['id'], name: 'Refactor, tuned' }),
    ]);
    const pristine = screen.getByRole('button', { name: `Open ${entry?.name}` });
    expect(within(pristine).queryByText('Built in')).toBeNull();
    expect(within(pristine).queryByText('Edited')).toBeNull();
    const edited = screen.getByRole('button', { name: 'Open Refactor, tuned' });
    expect(within(edited).queryByText('Built in')).toBeNull();
    expect(within(edited).getByText('Edited')).toBeDefined();
  });

  it('shows no restore button when every built-in is unchanged', () => {
    const workflows = WORKFLOW_LIBRARY.map((entry) =>
      seeded({
        id: `wf_seed_${entry.slug}_ws-1` as Workflow['id'],
        name: entry.name,
        steps: entry.steps.map((libraryStep, ordinal) => ({
          ...step(ordinal, libraryStep.role, `${entry.slug}-${libraryStep.name}`),
          name: libraryStep.name,
          promptPrefix: libraryStep.promptPrefix,
          expectedOutput: libraryStep.expectedOutput,
        })),
      }),
    );
    renderList(workflows);
    expect(screen.queryByRole('button', { name: 'Restore built-in workflows' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Workflow actions' })).toBeNull();
  });

  it('keeps the restore button off when the missing built-ins were never there', () => {
    renderList([seeded()]);
    expect(screen.queryByRole('button', { name: 'Restore built-in workflows' })).toBeNull();
  });

  it('shows the empty state when there is nothing to list', () => {
    renderList([]);
    expect(screen.getByText('No workflows yet')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Restore built-in workflows' })).toBeNull();
    expect(screen.getByText(/^Chain several agents in one session\./).textContent).not.toContain(
      'restore',
    );
  });

  it('restores the removed built-ins at once from an empty list', async () => {
    const onRestore = vi.fn(async () => undefined);
    render(
      <WorkflowList
        workflows={[]}
        removedBuiltinIds={new Set([`wf_seed_${WORKFLOW_LIBRARY[0]?.slug}_ws-1`])}
        isRestoring={false}
        runs={null}
        onOpen={vi.fn()}
        onShowRuns={vi.fn()}
        onStart={vi.fn()}
        onDelete={vi.fn(async () => undefined)}
        onDuplicate={vi.fn()}
        onRestore={onRestore}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Restore built-in workflows' }));
    await vi.waitFor(() => expect(onRestore).toHaveBeenCalledWith([WORKFLOW_LIBRARY[0]?.slug]));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
