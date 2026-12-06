// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { closeWorktreeAction } from './closeWorktreeAction';

describe('closeWorktreeAction', () => {
  it('opens the cleanup list in Storage and removes nothing itself', async () => {
    const open = vi.fn();
    const action = closeWorktreeAction({ open });

    expect(action?.label).toBe('Clean up in Storage');
    expect(action?.requiresConfirm).toBeUndefined();
    await action?.run();

    expect(open).toHaveBeenCalledTimes(1);
  });
});
