// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Archive, Cpu, Trash2 } from '../icons';
import { ContextMenu } from '../components/ContextMenu/ContextMenu';
import { OverflowMenu } from '../components/OverflowMenu';
import type { MenuEntry, MenuItemEntry } from '../components/ContextMenu/menuTypes';

afterEach(cleanup);

type Select = (choice: string | null) => void;

type Spies = {
  readonly archive: Mock<Select>;
  readonly remove: Mock<Select>;
  readonly model: Mock<Select>;
  readonly blocked: Mock<Select>;
};

const entriesFor = (spies: Spies): ReadonlyArray<MenuEntry> => [
  {
    kind: 'item',
    key: 'archive',
    label: 'Archive',
    icon: Archive,
    hint: '⌘⇧A',
    onSelect: spies.archive,
  },
  {
    kind: 'item',
    key: 'model',
    label: 'Change model',
    icon: Cpu,
    choices: [
      { id: 'opus', label: 'Opus 5.5', isCurrent: true },
      { id: 'sonnet', label: 'Sonnet 5', isCurrent: false },
    ],
    onSelect: spies.model,
  },
  {
    kind: 'item',
    key: 'diff',
    label: 'Diff',
    blockedReason: 'Add a project to this session first',
    onSelect: spies.blocked,
  },
  { kind: 'separator', key: 'danger' },
  {
    kind: 'item',
    key: 'delete',
    label: 'Delete',
    icon: Trash2,
    isDestructive: true,
    confirm: {
      title: 'Delete session?',
      description: 'Removes the Harborline payout export session.',
      confirmLabel: 'Delete',
      role: 'danger',
    },
    onSelect: spies.remove,
  },
];

const renderMenu = () => {
  const spies: Spies = {
    archive: vi.fn<Select>(),
    remove: vi.fn<Select>(),
    model: vi.fn<Select>(),
    blocked: vi.fn<Select>(),
  };
  const onClose = vi.fn();
  render(
    <ContextMenu
      label="Session actions"
      point={{ x: 20, y: 20 }}
      entries={entriesFor(spies)}
      onClose={onClose}
    />,
  );
  return { spies, onClose };
};

const focused = (): string => document.activeElement?.getAttribute('data-menu-label') ?? '';

describe('ContextMenu', () => {
  it('moves the focus into the menu only once it is visible, since a hidden one refuses it', () => {
    const seen: Array<string | undefined> = [];
    const focus = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function record(
      this: HTMLElement,
    ) {
      seen.push(this.closest<HTMLElement>('[data-context-menu]')?.style.visibility);
    });

    renderMenu();

    focus.mockRestore();
    expect(seen).toEqual(['visible']);
  });

  it('opens at the pointer with the first row focused and arrows moving through rows', () => {
    renderMenu();
    expect(screen.getByRole('menu', { name: 'Session actions' })).toBeDefined();
    expect(focused()).toBe('Archive');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(focused()).toBe('Change model');
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(focused()).toBe('Delete');
  });

  it('jumps to the first row that starts with the typed letters', () => {
    renderMenu();
    fireEvent.keyDown(document.activeElement!, { key: 'd' });
    expect(focused()).toBe('Diff');
    fireEvent.keyDown(document.activeElement!, { key: 'e' });
    expect(focused()).toBe('Delete');
  });

  it('runs a plain row and closes', async () => {
    const { spies, onClose } = renderMenu();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /Archive/ }));
    });
    expect(spies.archive).toHaveBeenCalledWith(null);
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps a blocked row on one line, its reason a tooltip and a description, and never runs it', () => {
    const { spies, onClose } = renderMenu();
    const row = screen.getByRole('menuitem', { name: /Diff/ });
    expect(row.getAttribute('aria-disabled')).toBe('true');
    expect(row.textContent).not.toContain('Add a project to this session first');
    expect(row.getAttribute('aria-description')).toBe('Add a project to this session first');
    fireEvent.click(row);
    expect(spies.blocked).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('morphs into an inline confirm inside the menu before a destructive row runs', async () => {
    const { spies } = renderMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
    expect(screen.getByText('Delete session?')).toBeDefined();
    expect(spies.remove).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    });
    expect(spies.remove).toHaveBeenCalledTimes(1);
  });

  it('keeps the confirm open and shows the error when the row throws', async () => {
    const { spies, onClose } = renderMenu();
    spies.remove.mockRejectedValueOnce(new Error('Harborline export is still running'));
    fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    });

    expect((await screen.findByRole('alert')).textContent).toContain('still running');
    expect(screen.queryByText('Delete session?')).not.toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('disables an open confirm once its entry turns busy, disabled or blocked, and keeps Cancel', async () => {
    const onSelect = vi.fn<Select>();
    const entryWith = (held: Partial<MenuItemEntry>): MenuItemEntry => ({
      kind: 'item',
      key: 'delete',
      label: 'Delete',
      icon: Trash2,
      confirm: {
        title: 'Delete session?',
        description: 'Removes the Harborline payout export session.',
        confirmLabel: 'Delete',
        role: 'danger',
      },
      onSelect,
      ...held,
    });
    const view = (entry: MenuItemEntry) => (
      <ContextMenu
        label="Session actions"
        point={{ x: 20, y: 20 }}
        entries={[entry]}
        onClose={vi.fn()}
      />
    );
    const { rerender } = render(view(entryWith({})));
    fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
    const confirm = () => screen.getByRole('button', { name: 'Delete' });
    expect(confirm()).toHaveProperty('disabled', false);

    for (const held of [
      { isBusy: true },
      { isDisabled: true },
      { blockedReason: 'Harborline export is still running' },
    ]) {
      rerender(view(entryWith(held)));
      expect(confirm()).toHaveProperty('disabled', true);
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', false);
      await act(async () => {
        fireEvent.click(confirm());
      });
      expect(onSelect).not.toHaveBeenCalled();
    }
    screen.getByText('Harborline export is still running');

    rerender(view(entryWith({})));
    expect(confirm()).toHaveProperty('disabled', false);
  });

  it('lets a confirm pick one option and runs the row with it', async () => {
    const onSelect = vi.fn<Select>();
    render(
      <ContextMenu
        label="Data actions"
        point={{ x: 20, y: 20 }}
        entries={[
          {
            kind: 'item',
            key: 'clear',
            label: 'Clear data',
            icon: Trash2,
            confirm: {
              title: 'Clear data',
              description: 'Everything goes.',
              confirmLabel: 'Clear data',
              role: 'danger',
              options: [
                { id: 'site', label: 'This site', description: 'Only this site goes.' },
                { id: 'all', label: 'Everything', description: 'Every site goes.' },
              ],
            },
            onSelect,
          },
        ]}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('menuitem', { name: /Clear data/ }));
    screen.getByText('Only this site goes.');
    fireEvent.click(screen.getByRole('tab', { name: 'Everything' }));
    screen.getByText('Every site goes.');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Clear data' }));
    });
    expect(onSelect).toHaveBeenCalledWith('all');
  });

  it('cancels the confirm on Escape before it closes the menu', () => {
    const { onClose } = renderMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: /Delete/ }));
    fireEvent.keyDown(screen.getByText('Delete session?'), { key: 'Escape' });
    expect(screen.getByRole('menuitem', { name: /Delete/ })).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('opens one submenu level with ArrowRight and runs the chosen value', async () => {
    const { spies } = renderMenu();
    const row = screen.getByRole('menuitem', { name: /Change model/ });
    row.focus();
    fireEvent.keyDown(row, { key: 'ArrowRight' });
    const current = screen.getByRole('menuitemradio', { name: 'Opus 5.5' });
    expect(current.getAttribute('aria-checked')).toBe('true');
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Sonnet 5' }));
    });
    expect(spies.model).toHaveBeenCalledWith('sonnet');
  });

  it('closes on Escape pressed on the window while focus is outside the menu', () => {
    const { onClose } = renderMenu();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a click outside', () => {
    const { onClose } = renderMenu();
    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalled();
  });
});

describe('MenuList keyboard in an overflow menu', () => {
  it('moves through a ⋯ menu with the arrow keys', () => {
    render(
      <OverflowMenu
        entries={[
          { kind: 'item', key: 'a', label: 'Open in editor', onSelect: vi.fn() },
          { kind: 'item', key: 'b', label: 'Copy path', onSelect: vi.fn() },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /more actions/i }));
    expect(document.activeElement?.textContent).toBe('Open in editor');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toBe('Copy path');
  });
});

describe('a row that reports hover and focus', () => {
  const renderRows = () => {
    const active = vi.fn();
    const inactive = vi.fn();
    const select = vi.fn<Select>();
    render(
      <ContextMenu
        label="Session actions"
        point={{ x: 20, y: 20 }}
        entries={[
          {
            kind: 'item',
            key: 'archive',
            label: 'Archive',
            icon: Archive,
            iconClassName: 'text-agent-tester',
            onActive: active,
            onInactive: inactive,
            onSelect: select,
          },
          {
            kind: 'item',
            key: 'delete',
            label: 'Delete',
            icon: Trash2,
            isDisabled: true,
            onSelect: select,
          },
        ]}
        onClose={vi.fn()}
      />,
    );
    return { active, inactive, select };
  };

  it('calls onActive on hover and focus and onInactive on leave and blur', () => {
    const { active, inactive } = renderRows();
    const row = screen.getByRole('menuitem', { name: /Archive/ });
    active.mockClear();

    fireEvent.mouseEnter(row);
    expect(active).toHaveBeenCalledTimes(1);
    fireEvent.mouseLeave(row);
    expect(inactive).toHaveBeenCalledTimes(1);
    fireEvent.focus(row);
    expect(active).toHaveBeenCalledTimes(2);
    fireEvent.blur(row);
    expect(inactive).toHaveBeenCalledTimes(2);
  });

  it('tints the icon with the given class', () => {
    renderRows();
    const icon = screen.getByRole('menuitem', { name: /Archive/ }).querySelector('svg');
    expect(icon?.getAttribute('class')).toContain('text-agent-tester');
  });

  it('keeps a disabled row visible, marked disabled, and never runs it', () => {
    const { select } = renderRows();
    const row = screen.getByRole('menuitem', { name: /Delete/ });

    fireEvent.click(row);

    expect(row.getAttribute('aria-disabled')).toBe('true');
    expect(select).not.toHaveBeenCalled();
  });
});
