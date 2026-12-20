// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ContextMenu } from '../components/ContextMenu/ContextMenu';
import type { MenuEntry } from '../components/ContextMenu/menuTypes';

afterEach(cleanup);

type Select = (choice: string | null) => void;

const renderMenu = () => {
  const open: Mock<Select> = vi.fn<Select>();
  const editor: Mock<Select> = vi.fn<Select>();
  const rename: Mock<Select> = vi.fn<Select>();
  const onClose = vi.fn();
  const entries: ReadonlyArray<MenuEntry> = [
    {
      kind: 'item',
      key: 'goto',
      label: 'Go to',
      children: [
        { kind: 'item', key: 'open', label: 'Open', onSelect: open },
        {
          kind: 'item',
          key: 'editor',
          label: 'Open in editor',
          blockedReason: 'This session has no worktree yet',
          onSelect: editor,
        },
      ],
      onSelect: () => undefined,
    },
    { kind: 'item', key: 'rename', label: 'Rename', onSelect: rename },
  ];
  render(
    <ContextMenu
      label="Session actions"
      point={{ x: 20, y: 20 }}
      entries={entries}
      onClose={onClose}
    />,
  );
  return { open, editor, rename, onClose };
};

const focused = (): string => document.activeElement?.getAttribute('data-menu-label') ?? '';

const openGoTo = (): HTMLElement => {
  const parent = screen.getByRole('menuitem', { name: 'Go to' });
  parent.focus();
  fireEvent.keyDown(parent, { key: 'ArrowRight' });
  return parent;
};

describe('a menu row with a submenu', () => {
  it('opens on ArrowRight and focuses its first row', () => {
    renderMenu();
    expect(screen.queryByRole('menu', { name: 'Go to' })).toBeNull();
    openGoTo();
    screen.getByRole('menu', { name: 'Go to' });
    expect(focused()).toBe('Open');
  });

  it('closes on ArrowLeft and returns focus to the parent row', () => {
    renderMenu();
    const parent = openGoTo();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(screen.queryByRole('menu', { name: 'Go to' })).toBeNull();
    expect(document.activeElement).toBe(parent);
  });

  it('closes the whole menu on Escape', () => {
    const { onClose } = renderMenu();
    openGoTo();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves between its rows with the arrows without touching the parent list', () => {
    renderMenu();
    openGoTo();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(focused()).toBe('Open in editor');
  });

  it('runs a child and closes the menu', async () => {
    const { open, onClose } = renderMenu();
    openGoTo();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Open' }));
    });
    expect(open).toHaveBeenCalledWith(null);
    expect(onClose).toHaveBeenCalled();
  });

  it('asks first for a child that carries a confirm, and runs it only when confirmed', async () => {
    const wipe: Mock<Select> = vi.fn<Select>();
    const onClose = vi.fn();
    render(
      <ContextMenu
        label="Page menu"
        point={{ x: 20, y: 20 }}
        onClose={onClose}
        entries={[
          {
            kind: 'item',
            key: 'clear',
            label: 'Clear data',
            children: [
              {
                kind: 'item',
                key: 'wipe',
                label: 'Clear every site in Harborline',
                confirm: {
                  role: 'danger',
                  title: 'Clear every site in Harborline',
                  description: 'Signs you out of every site in Harborline.',
                  confirmLabel: 'Clear every site in Harborline',
                },
                onSelect: wipe,
              },
            ],
            onSelect: () => undefined,
          },
        ]}
      />,
    );
    const parent = screen.getByRole('menuitem', { name: 'Clear data' });
    parent.focus();
    fireEvent.keyDown(parent, { key: 'ArrowRight' });

    fireEvent.click(screen.getByRole('menuitem', { name: 'Clear every site in Harborline' }));

    expect(wipe).not.toHaveBeenCalled();
    screen.getByText('Signs you out of every site in Harborline.');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Clear every site in Harborline' }));
    });
    expect(wipe).toHaveBeenCalledWith(null);
    expect(onClose).toHaveBeenCalled();
  });

  it('opens the choices of a child instead of running it without one', async () => {
    const copyPath: Mock<Select> = vi.fn<Select>();
    const onClose = vi.fn();
    render(
      <ContextMenu
        label="Session actions"
        point={{ x: 20, y: 20 }}
        entries={[
          {
            kind: 'item',
            key: 'copy',
            label: 'Copy',
            children: [
              {
                kind: 'item',
                key: 'path',
                label: 'Worktree path',
                choices: [
                  { id: 'ledger-core', label: 'ledger-core', isCurrent: false },
                  { id: 'payments-api', label: 'payments-api', isCurrent: false },
                  { id: 'all', label: 'Copy all paths', isCurrent: false },
                ],
                onSelect: copyPath,
              },
            ],
            onSelect: () => undefined,
          },
        ]}
        onClose={onClose}
      />,
    );
    const parent = screen.getByRole('menuitem', { name: 'Copy' });
    parent.focus();
    fireEvent.keyDown(parent, { key: 'ArrowRight' });
    const child = screen.getByRole('menuitem', { name: 'Worktree path' });
    fireEvent.keyDown(child, { key: 'ArrowRight' });

    expect(copyPath).not.toHaveBeenCalled();
    screen.getByRole('menu', { name: 'Worktree path' });
    expect(child.getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'Worktree path' })).toBeNull();
    expect(document.activeElement).toBe(child);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(child);
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemradio', { name: 'Copy all paths' }));
    });
    expect(copyPath).toHaveBeenCalledWith('all');
    expect(onClose).toHaveBeenCalled();
  });

  it('keeps a blocked child listed with its reason and never runs it', () => {
    const { editor, onClose } = renderMenu();
    openGoTo();
    const row = screen.getByRole('menuitem', { name: 'Open in editor' });
    expect(row.getAttribute('aria-disabled')).toBe('true');
    expect(row.getAttribute('aria-description')).toBe('This session has no worktree yet');
    fireEvent.click(row);
    expect(editor).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('a choice panel with described choices', () => {
  it('shows each description and hint under its label and keeps the label as the name', () => {
    const pick = vi.fn<Select>();
    render(
      <ContextMenu
        label="Add to the goal"
        point={{ x: 20, y: 20 }}
        entries={[
          {
            kind: 'item',
            key: 'use-workflow',
            label: 'Use a workflow',
            choices: [
              {
                id: 'fix',
                label: 'Fix a bug',
                isCurrent: true,
                description: 'Reproduce it with a failing test, then fix it.',
                hint: '3 steps: Scout, Implementer, Tester',
              },
              { id: 'refactor', label: 'Refactor', isCurrent: false },
            ],
            onSelect: pick,
          },
        ]}
        onClose={vi.fn()}
      />,
    );
    const parent = screen.getByRole('menuitem', { name: 'Use a workflow' });
    parent.focus();
    fireEvent.keyDown(parent, { key: 'ArrowRight' });

    const fix = screen.getByRole('menuitemradio', { name: 'Fix a bug' });
    expect(fix.textContent).toContain('Reproduce it with a failing test, then fix it.');
    expect(fix.textContent).toContain('3 steps: Scout, Implementer, Tester');
    expect(fix.getAttribute('aria-describedby')).not.toBeNull();
    const plain = screen.getByRole('menuitemradio', { name: 'Refactor' });
    expect(plain.getAttribute('aria-describedby')).toBeNull();
  });
});
