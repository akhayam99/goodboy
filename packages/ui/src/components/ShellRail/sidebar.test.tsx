// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Inbox } from '../../icons';
import { PinnedRow } from './PinnedRow';
import { ShellRailItem } from './ShellRailItem';
import { SidebarSection } from './SidebarSection';
import { SHELL_RAIL_WIDTH_PX } from './shellRailGeometry';
import { ShellRail } from '.';

afterEach(cleanup);

const renderSidebar = ({ onPinned = vi.fn() }: { readonly onPinned?: () => void }) =>
  render(
    <ShellRail label="Places" form="sidebar">
      <ShellRailItem
        id="board"
        icon={Inbox}
        label="Board"
        mark={{ kind: 'count', count: 3, name: '3 need you' }}
        isCurrent
        onSelect={vi.fn()}
      />
      <SidebarSection label="Pinned">
        <PinnedRow
          id="session-1"
          title="Fix webhook retries"
          mark={{ kind: 'state', state: 'running' }}
          markLabel="running"
          onSelect={onPinned}
        />
        <PinnedRow
          id="session-2"
          title="Open now"
          mark={{ kind: 'empty' }}
          isCurrent
          isGuest
          onSelect={vi.fn()}
        />
      </SidebarSection>
    </ShellRail>,
  );

describe('the sidebar form of the shell rail', () => {
  it('draws one fixed-width column of rows with the word beside the icon', () => {
    renderSidebar({});

    const rail = screen.getByRole('navigation', { name: 'Places' });
    expect(rail.getAttribute('data-shell-rail')).toBe('sidebar');
    expect(rail.style.width).toBe(`${SHELL_RAIL_WIDTH_PX.sidebar}px`);
    const board = within(rail).getByRole('button', { name: 'Board, 3 need you' });
    expect(board.textContent).toContain('Board');
    expect(board.getAttribute('aria-current')).toBe('page');
  });

  it('groups the pinned rows under their own name', () => {
    renderSidebar({});

    const group = screen.getByRole('group', { name: 'Pinned' });
    expect(within(group).getAllByRole('button')).toHaveLength(2);
  });

  it('draws a pinned row as a mark and a readable title, and opens it on a click', () => {
    const onPinned = vi.fn();
    renderSidebar({ onPinned });

    const row = screen.getByRole('button', { name: /Fix webhook retries/ });
    expect(row.querySelector('[data-status-mark="state"]')).not.toBeNull();
    fireEvent.click(row);
    expect(onPinned).toHaveBeenCalledOnce();
  });

  it('marks the open row as current and the unpinned one as a guest', () => {
    renderSidebar({});

    const guest = screen.getByRole('button', { name: /Open now/ });
    expect(guest.getAttribute('data-pinned-row')).toBe('guest');
    expect(guest.getAttribute('data-selected')).toBe('true');
  });

  it('moves between rows with the arrow keys', () => {
    renderSidebar({});

    const board = screen.getByRole('button', { name: /Board/ });
    board.focus();
    fireEvent.keyDown(board, { key: 'ArrowDown' });

    expect(document.activeElement?.getAttribute('data-shell-rail-item')).toBe('session-1');
  });
});

describe('a quiet count mark', () => {
  it('draws the count in the neutral tone and names it on the row', () => {
    const { container } = render(
      <ShellRail label="Places" form="sidebar">
        <ShellRailItem
          id="workspace"
          icon={Inbox}
          label="Switch workspace: Acme"
          mark={{ kind: 'count', count: 2, tone: 'neutral', name: '2 projects behind' }}
          onSelect={vi.fn()}
        />
      </ShellRail>,
    );

    expect(container.querySelector('[data-count-badge]')?.getAttribute('data-count-badge')).toBe(
      'neutral',
    );
    expect(
      screen.queryByRole('button', { name: 'Switch workspace: Acme, 2 projects behind' }),
    ).not.toBeNull();
  });
});
