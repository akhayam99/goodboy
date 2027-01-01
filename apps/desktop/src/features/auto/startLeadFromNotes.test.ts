import {
  brandId,
  type ContextSlot,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LeadStartPorts } from './leadStartPorts';
import { startLeadFromNotes } from './startLeadFromNotes';

const OLD = brandId<SessionId>({ value: 'session-old' });
const NEW = brandId<SessionId>({ value: 'session-new' });
const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-1' });

const slots: ReadonlyArray<ContextSlot> = [
  { key: 'goal', value: 'Pause a subscription in payments-api', enabled: true },
  { key: 'decisions', value: '- D1 Webhook carries paused', enabled: true },
];

const createTask = vi.fn<LeadStartPorts['createTask']>(async () => NEW);
const carryOf = vi.fn<LeadStartPorts['carryOf']>(async () => ({
  level: null,
  mode: 'plan',
  limitUsd: 4,
  guidance: 'Keep it small.',
}));
const startLead = vi.fn<LeadStartPorts['startLead']>(async () => undefined);
const discardTask = vi.fn<LeadStartPorts['discardTask']>(async () => undefined);
const openTask = vi.fn<LeadStartPorts['openTask']>();

let isNewGone = false;

const ports: LeadStartPorts = {
  taskOf: ({ sessionId }) =>
    sessionId === OLD || (sessionId === NEW && !isNewGone)
      ? {
          workspaceId: WORKSPACE,
          slots,
          decisions: [],
          projectIds: [
            brandId<ProjectId>({ value: 'project-a' }),
            brandId<ProjectId>({ value: 'project-b' }),
          ],
        }
      : null,
  carryOf,
  createTask,
  startLead,
  discardTask,
  openTask,
};

describe('startLeadFromNotes', () => {
  beforeEach(() => {
    isNewGone = false;
    createTask.mockClear();
    startLead.mockClear();
    discardTask.mockClear();
    openTask.mockClear();
  });

  it('makes a task in the same projects and asks it with its goal and the notes', async () => {
    const started = await startLeadFromNotes({
      sessionId: OLD,
      goal: 'Add invoices to Harborline.',
      ports,
    });

    expect(started).toEqual({ sessionId: NEW, isNew: true });
    expect(createTask).toHaveBeenCalledWith({
      workspaceId: WORKSPACE,
      goal: 'Add invoices to Harborline.',
      projectIds: ['project-a', 'project-b'],
    });
    const { ask, carried = '' } = startLead.mock.calls[0]?.[0] ?? {};
    expect(ask).toBe('Add invoices to Harborline.');
    expect(carried).toContain('- D1 Webhook carries paused');
    expect(carried).not.toContain('Pause a subscription in payments-api');
  });

  it('opens the task already made on a second tap', async () => {
    const goal = 'Move ledger-core to cents.';
    await startLeadFromNotes({ sessionId: OLD, goal: goal, ports });
    createTask.mockClear();

    const again = await startLeadFromNotes({ sessionId: OLD, goal: goal, ports });

    expect(again).toEqual({ sessionId: NEW, isNew: false });
    expect(createTask).not.toHaveBeenCalled();
    expect(openTask).toHaveBeenCalledWith({ sessionId: NEW });
  });

  it('carries the cap, the guidance and Read only to the new Lead', async () => {
    await startLeadFromNotes({ sessionId: OLD, goal: 'Ship Northwind exports.', ports });

    expect(startLead.mock.calls[0]?.[0].carry).toEqual({
      level: null,
      mode: 'plan',
      limitUsd: 4,
      guidance: 'Keep it small.',
    });
  });

  it('never opens a task that was deleted, it starts again', async () => {
    const goal = 'Archive Acme invoices.';
    await startLeadFromNotes({ sessionId: OLD, goal: goal, ports });
    isNewGone = true;
    createTask.mockClear();
    openTask.mockClear();

    const again = await startLeadFromNotes({ sessionId: OLD, goal: goal, ports });

    expect(createTask).toHaveBeenCalledTimes(1);
    expect(openTask).not.toHaveBeenCalledWith({ sessionId: NEW });
    expect(again.isNew).toBe(true);
  });

  it('shares one start between two taps in flight', async () => {
    const goal = 'Rename notify-relay topics.';
    const [first, second] = await Promise.all([
      startLeadFromNotes({ sessionId: OLD, goal: goal, ports }),
      startLeadFromNotes({ sessionId: OLD, goal: goal, ports }),
    ]);

    expect(first).toBe(second);
    expect(createTask).toHaveBeenCalledTimes(1);
  });

  it('discards the new task and goes back when the Lead does not start', async () => {
    const goal = 'Cut a Cascadia release.';
    startLead.mockRejectedValueOnce(new Error('no mount'));

    await expect(startLeadFromNotes({ sessionId: OLD, goal: goal, ports })).rejects.toThrow(
      'no mount',
    );

    expect(discardTask).toHaveBeenCalledWith({ sessionId: NEW });
    expect(openTask).toHaveBeenCalledWith({ sessionId: OLD });
    createTask.mockClear();
    await startLeadFromNotes({ sessionId: OLD, goal: goal, ports });
    expect(createTask).toHaveBeenCalledTimes(1);
  });

  it('creates nothing when the task is gone', async () => {
    await expect(
      startLeadFromNotes({
        sessionId: brandId<SessionId>({ value: 'gone' }),
        goal: 'Any goal.',
        ports,
      }),
    ).rejects.toThrow('no longer here');

    expect(createTask).not.toHaveBeenCalled();
  });
});
