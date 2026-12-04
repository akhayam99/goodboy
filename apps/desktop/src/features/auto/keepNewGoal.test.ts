import type { SessionId } from '@goodboy/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SESSION = 'session-lead' as SessionId;

const upsertContextSlot = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock('@goodboy/db', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  upsertContextSlot,
}));

vi.mock('../../shared/lib/db', () => ({ tauriDatabase: {} }));

describe('keepNewGoal', () => {
  beforeEach(() => {
    upsertContextSlot.mockClear();
  });

  it('writes the goal as the summarizer and remembers that the offer was dismissed', async () => {
    const { useAppStore } = await import('../../store');
    useAppStore.setState({
      sessionSlots: {
        [SESSION]: [{ key: 'goal', value: 'Pause a subscription in payments-api', enabled: true }],
      },
      dismissedNewGoals: {},
    });
    const { keepNewGoal } = await import('./keepNewGoal');

    await keepNewGoal({ sessionId: SESSION, goal: 'Add invoices to Harborline.' });

    expect(upsertContextSlot).toHaveBeenCalledWith(
      {},
      SESSION,
      { key: 'goal', value: 'Add invoices to Harborline.', enabled: true },
      'summarizer',
    );
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: 'goal', value: 'Add invoices to Harborline.', enabled: true },
    ]);
    expect(useAppStore.getState().dismissedNewGoals[SESSION]).toBe('Add invoices to Harborline.');
  });

  it('keeps the old goal and the offer when the write fails', async () => {
    upsertContextSlot.mockRejectedValueOnce(new Error('disk full'));
    const { useAppStore } = await import('../../store');
    useAppStore.setState({
      sessionSlots: {
        [SESSION]: [{ key: 'goal', value: 'Pause a subscription in payments-api', enabled: true }],
      },
      dismissedNewGoals: {},
    });
    const { keepNewGoal } = await import('./keepNewGoal');

    await expect(
      keepNewGoal({ sessionId: SESSION, goal: 'Add invoices to Harborline.' }),
    ).rejects.toThrow('disk full');

    expect(useAppStore.getState().sessionSlots[SESSION]?.[0]?.value).toBe(
      'Pause a subscription in payments-api',
    );
    expect(useAppStore.getState().dismissedNewGoals[SESSION]).toBeUndefined();
  });
});
