// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type Workflow,
  type WorkflowId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, aWorkflowRun } from '@goodboy/types/testing';
import { workersOf } from './workersOf';

const FIX = brandId<WorkflowId>({ value: 'workflow-fix' });
const SHIP = brandId<WorkflowId>({ value: 'workflow-ship' });

type WorkflowParams = {
  readonly id: WorkflowId;
  readonly name: string;
};

const workflowOf = ({ id, name }: WorkflowParams): Workflow => ({
  id,
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
  name,
  description: '',
  steps: [],
  createdAt: brandId<IsoDateTime>({ value: '2026-11-01T10:00:00.000Z' }),
  updatedAt: brandId<IsoDateTime>({ value: '2026-11-01T10:00:00.000Z' }),
});

const WORKFLOWS = [
  workflowOf({ id: FIX, name: 'Fix a bug' }),
  workflowOf({ id: SHIP, name: 'Ship a feature' }),
];

type RunParams = {
  readonly workflowId: WorkflowId;
  readonly at: string;
};

const runAt = ({ workflowId, at }: RunParams) =>
  aWorkflowRun({ workflowId, createdAt: brandId<IsoDateTime>({ value: at }) });

const SINCE = Date.parse('2026-12-01T00:00:00.000Z');

describe('workersOf', () => {
  it('names you with your roles and the Lead with the workflow count', () => {
    const rows = workersOf({
      name: 'Robin Hale',
      roles: ['Tech Lead'],
      workflows: WORKFLOWS,
      sessions: [],
      sinceMs: SINCE,
    });
    expect(rows[0]).toEqual({ kind: 'you', title: 'Robin Hale', detail: 'You · tech lead' });
    expect(rows[1]).toEqual({
      kind: 'lead',
      title: 'Lead and 2 workflows',
      detail: 'No workflow ran this month',
    });
  });

  it('finds the workflow that ran most this month and skips old and discarded runs', () => {
    const sessions = [
      aSession({
        workflowRuns: [
          runAt({ workflowId: FIX, at: '2026-12-10T10:00:00.000Z' }),
          runAt({ workflowId: FIX, at: '2026-12-11T10:00:00.000Z' }),
          runAt({ workflowId: SHIP, at: '2026-12-12T10:00:00.000Z' }),
          runAt({ workflowId: SHIP, at: '2026-11-01T10:00:00.000Z' }),
          runAt({ workflowId: SHIP, at: '2026-11-02T10:00:00.000Z' }),
          {
            ...runAt({ workflowId: SHIP, at: '2026-12-13T10:00:00.000Z' }),
            discardedAt: brandId<IsoDateTime>({ value: '2026-12-13T11:00:00.000Z' }),
          },
        ],
      }),
    ];
    const rows = workersOf({ name: '', roles: [], workflows: WORKFLOWS, sessions, sinceMs: SINCE });
    expect(rows[1]?.detail).toBe('Fix a bug ran 2 times this month');
  });

  it('falls back to You when no name is set', () => {
    const rows = workersOf({ name: ' ', roles: [], workflows: [], sessions: [], sinceMs: SINCE });
    expect(rows[0]).toEqual({ kind: 'you', title: 'You', detail: '' });
    expect(rows[1]?.title).toBe('Lead and 0 workflows');
  });
});
