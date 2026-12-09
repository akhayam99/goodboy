// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { IsoDateTime, StepId, Workflow, WorkflowId, WorkspaceId } from '@goodboy/types';
import { brandedId } from '../../../history/testing/brandedId';
import { startWorkflowPlusOf } from './startWorkflowPlusOf';

const NOW = brandedId<IsoDateTime>({ value: '2026-12-09T09:00:00.000Z' });
const WORKFLOW_ID = brandedId<WorkflowId>({ value: 'workflow-fix' });

const FIX_A_BUG: Workflow = {
  id: WORKFLOW_ID,
  workspaceId: brandedId<WorkspaceId>({ value: 'workspace-harborline' }),
  name: 'Fix a bug',
  description: 'Reproduce it with a failing test, then fix it.',
  steps: [
    {
      id: brandedId<StepId>({ value: 'step-find' }),
      workflowId: WORKFLOW_ID,
      ordinal: 0,
      name: 'Find',
      role: 'scout',
      promptPrefix: '',
    },
    {
      id: brandedId<StepId>({ value: 'step-fix' }),
      workflowId: WORKFLOW_ID,
      ordinal: 1,
      name: 'Fix',
      role: 'implementer',
      promptPrefix: '',
    },
  ],
  isPreset: true,
  createdAt: NOW,
  updatedAt: NOW,
};

const BLANK: Workflow = { ...FIX_A_BUG, name: 'Refactor', description: '   ', steps: [] };

describe('startWorkflowPlusOf', () => {
  it('describes each workflow with its description and the roles it calls', () => {
    const [entry] = startWorkflowPlusOf({
      presets: [FIX_A_BUG],
      takenId: null,
      onUse: vi.fn(),
    });

    expect(entry?.kind).toBe('item');
    const choices = entry?.kind === 'item' ? (entry.choices ?? []) : [];
    expect(choices).toEqual([
      {
        id: WORKFLOW_ID,
        label: 'Fix a bug',
        isCurrent: false,
        description: 'Reproduce it with a failing test, then fix it.',
        hint: '2 steps: Scout, Implementer',
      },
    ]);
  });

  it('leaves out the lines a workflow has nothing to say for', () => {
    const [entry] = startWorkflowPlusOf({ presets: [BLANK], takenId: null, onUse: vi.fn() });

    const choices = entry?.kind === 'item' ? (entry.choices ?? []) : [];
    expect(choices[0]).toMatchObject({ description: null, hint: null });
  });
});
