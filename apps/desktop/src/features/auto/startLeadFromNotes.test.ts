import type { ContextSlot, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LeadStartPorts } from './leadStartPorts';
import { startLeadFromNotes } from './startLeadFromNotes';

const OLD = 'session-old' as SessionId;
const NEW = 'session-new' as SessionId;
const WORKSPACE = 'ws-1' as WorkspaceId;

const slots: ReadonlyArray<ContextSlot> = [
  { key: 'goal', value: 'Pause a subscription in payments-api', enabled: true },
  { key: 'decisions', value: '- D1 Webhook carries paused', enabled: true },
];

const createTask = vi.fn<LeadStartPorts['createTask']>(async () => NEW);
const startLead = vi.fn<LeadStartPorts['startLead']>(async () => undefined);
const discardTask = vi.fn<LeadStartPorts['discardTask']>(async () => undefined);
const openTask = vi.fn<LeadStartPorts['openTask']>();

const ports: LeadStartPorts = {
  taskOf: ({ sessionId }) =>
    sessionId === OLD
      ? {
          workspaceId: WORKSPACE,
          slots,
          projectIds: ['project-a' as ProjectId, 'project-b' as ProjectId],
        }
      : null,
  createTask,
  startLead,
  discardTask,
  openTask,
};

describe('startLeadFromNotes', () => {
  beforeEach(() => {
    createTask.mockClear();
    startLead.mockClear();
    discardTask.mockClear();
    openTask.mockClear();
  });

  it('makes a task in the same projects and asks it with the new goal and the notes', async () => {
    const started = await startLeadFromNotes({
      sessionId: OLD,
      newGoal: 'Add invoices to Harborline.',
      ports,
    });

    expect(started).toEqual({ sessionId: NEW, isNew: true });
    expect(createTask).toHaveBeenCalledWith({
      workspaceId: WORKSPACE,
      goal: 'Add invoices to Harborline.',
      projectIds: ['project-a', 'project-b'],
    });
    const ask = startLead.mock.calls[0]?.[0].ask ?? '';
    expect(ask.startsWith('Add invoices to Harborline.')).toBe(true);
    expect(ask).toContain('- D1 Webhook carries paused');
    expect(ask).not.toContain('Pause a subscription in payments-api');
  });

  it('opens the task already made on a second tap', async () => {
    const goal = 'Move ledger-core to cents.';
    await startLeadFromNotes({ sessionId: OLD, newGoal: goal, ports });
    createTask.mockClear();

    const again = await startLeadFromNotes({ sessionId: OLD, newGoal: goal, ports });

    expect(again).toEqual({ sessionId: NEW, isNew: false });
    expect(createTask).not.toHaveBeenCalled();
    expect(openTask).toHaveBeenCalledWith({ sessionId: NEW });
  });

  it('shares one start between two taps in flight', async () => {
    const goal = 'Rename notify-relay topics.';
    const [first, second] = await Promise.all([
      startLeadFromNotes({ sessionId: OLD, newGoal: goal, ports }),
      startLeadFromNotes({ sessionId: OLD, newGoal: goal, ports }),
    ]);

    expect(first).toBe(second);
    expect(createTask).toHaveBeenCalledTimes(1);
  });

  it('discards the new task and goes back when the Lead does not start', async () => {
    const goal = 'Cut a Cascadia release.';
    startLead.mockRejectedValueOnce(new Error('no mount'));

    await expect(startLeadFromNotes({ sessionId: OLD, newGoal: goal, ports })).rejects.toThrow(
      'no mount',
    );

    expect(discardTask).toHaveBeenCalledWith({ sessionId: NEW });
    expect(openTask).toHaveBeenCalledWith({ sessionId: OLD });
    createTask.mockClear();
    await startLeadFromNotes({ sessionId: OLD, newGoal: goal, ports });
    expect(createTask).toHaveBeenCalledTimes(1);
  });

  it('creates nothing when the task is gone', async () => {
    await expect(
      startLeadFromNotes({ sessionId: 'gone' as SessionId, newGoal: 'Any goal.', ports }),
    ).rejects.toThrow('no longer here');

    expect(createTask).not.toHaveBeenCalled();
  });
});
