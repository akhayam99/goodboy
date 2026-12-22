import { describe, expect, it, vi } from 'vitest';
import type { MenuEntry } from '@goodboy/ui';
import { Copy } from '@goodboy/ui/icons';
import { toMenuEntries } from './toMenuEntries';
import type { ActionEnv, ResolvedAction } from './types';

const ENV: ActionEnv = {
  getState: vi.fn<ActionEnv['getState']>(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
};

const actionOf = (overrides: Partial<ResolvedAction>): ResolvedAction => ({
  id: 'diff.push',
  label: 'Push',
  shortLabel: 'Push',
  ariaLabel: null,
  icon: Copy,
  iconClassName: null,
  group: 'act',
  slot: 'menu',
  pendingLabel: 'Pushing…',
  doneLabel: null,
  shortcut: null,
  preview: null,
  description: null,
  blockedReason: null,
  confirm: null,
  isUndoable: false,
  choices: null,
  isBusy: false,
  ...overrides,
});

const itemOf = ({ entries }: { readonly entries: ReadonlyArray<MenuEntry> }) => {
  const [entry] = entries;
  return entry?.kind === 'item' ? entry : null;
};

describe('toMenuEntries', () => {
  it('draws the row of a run that waits busy, with its word and the seconds', () => {
    const entries = toMenuEntries({
      actions: [actionOf({})],
      env: ENV,
      run: async () => undefined,
      busy: { actionId: 'diff.push', word: null, seconds: 5 },
    });
    const item = itemOf({ entries });
    expect(item?.isBusy).toBe(true);
    expect(item?.label).toBe('Pushing… 5s');
  });

  it('leaves the other rows of the object idle', () => {
    const entries = toMenuEntries({
      actions: [actionOf({ id: 'diff.rebase', label: 'Rebase', pendingLabel: 'Rebasing…' })],
      env: ENV,
      run: async () => undefined,
      busy: { actionId: 'diff.push', word: null, seconds: null },
    });
    const item = itemOf({ entries });
    expect(item?.isBusy).toBe(false);
    expect(item?.label).toBe('Rebase');
  });

  it('blocks a row that would claim the same run, and says why', () => {
    const entries = toMenuEntries({
      actions: [actionOf({ id: 'diff.rebase', label: 'Rebase', pendingLabel: 'Rebasing…' })],
      env: ENV,
      run: async () => undefined,
      busy: { actionId: 'diff.push', word: null, seconds: null },
    });
    expect(itemOf({ entries })?.blockedReason).toBe('Another action is running here.');
  });

  it('keeps a row with no pending word working while a run waits', () => {
    const entries = toMenuEntries({
      actions: [actionOf({ id: 'diff.copyBranch', label: 'Copy branch name', pendingLabel: null })],
      env: ENV,
      run: async () => undefined,
      busy: { actionId: 'diff.push', word: null, seconds: null },
    });
    expect(itemOf({ entries })?.blockedReason).toBeNull();
  });

  it('draws a row busy when its own fact says the work runs', () => {
    const entries = toMenuEntries({
      actions: [actionOf({ id: 'diff.rebase', label: 'Rebase', isBusy: true })],
      env: ENV,
      run: async () => undefined,
    });
    expect(itemOf({ entries })?.isBusy).toBe(true);
  });

  it('lets a confirmed row reject so the confirmation can show the error', async () => {
    const showToast = vi.fn();
    const entries = toMenuEntries({
      actions: [
        actionOf({
          confirm: {
            title: 'Push to Northwind?',
            description: 'Sends 2 commits to payments-api.',
            confirmLabel: 'Push',
            role: 'primary',
          },
        }),
      ],
      env: { ...ENV, showToast },
      run: async () => {
        throw new Error('remote rejected the push');
      },
    });

    await expect(itemOf({ entries })?.onSelect(null)).rejects.toThrow('remote rejected the push');
    expect(showToast).not.toHaveBeenCalled();
  });

  it('keeps the toast for a row that closes before it runs', async () => {
    const showToast = vi.fn();
    const entries = toMenuEntries({
      actions: [actionOf({})],
      env: { ...ENV, showToast },
      run: async () => {
        throw new Error('remote rejected the push');
      },
    });

    await itemOf({ entries })?.onSelect(null);

    expect(showToast).toHaveBeenCalledOnce();
  });
});
