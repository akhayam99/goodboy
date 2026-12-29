// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArrowDownToLine, Inbox } from '../../icons';
import { PinnedRow } from './PinnedRow';
import { RailCountButton } from './RailCountButton';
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
          kind="open"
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
    expect(rail.style.width).toBe(`var(--goodboy-sidebar-width, ${SHELL_RAIL_WIDTH_PX.sidebar}px)`);
    const board = within(rail).getByRole('button', { name: 'Board, 3 need you' });
    expect(board.textContent).toContain('Board');
    expect(board.getAttribute('aria-current')).toBe('page');
  });

  it('groups the pinned rows under their own name', () => {
    renderSidebar({});

    const group = screen.getByRole('group', { name: 'Pinned' });
    expect(within(group).getAllByRole('button')).toHaveLength(2);
  });

  it('draws a pinned row as a readable title with its mark at the end, and opens it on a click', () => {
    const onPinned = vi.fn();
    renderSidebar({ onPinned });

    const row = screen.getByRole('button', { name: /Fix webhook retries/ });
    expect(row.lastElementChild?.getAttribute('data-status-mark')).toBe('state');
    expect(row.firstElementChild?.textContent).toBe('Fix webhook retries');
    fireEvent.click(row);
    expect(onPinned).toHaveBeenCalledOnce();
  });

  it('marks the current row and tells a pinned row from an open one', () => {
    renderSidebar({});

    const open = screen.getByRole('button', { name: /Open now/ });
    expect(open.getAttribute('data-session-row')).toBe('open');
    expect(open.getAttribute('data-selected')).toBe('true');
    expect(open.className).toContain('place-pill');
    expect(open.querySelector('[data-status-mark]')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Fix webhook retries/ }).getAttribute('data-session-row'),
    ).toBe('pinned');
  });

  it('keeps a bounded section in its own scroll region and a plain one without', () => {
    render(
      <ShellRail label="Places" form="sidebar">
        <SidebarSection label="Sessions" scroll="fill">
          <PinnedRow id="session-1" title="One" mark={{ kind: 'empty' }} onSelect={vi.fn()} />
        </SidebarSection>
        <SidebarSection label="Pinned" scroll="cap">
          <PinnedRow id="session-2" title="Two" mark={{ kind: 'empty' }} onSelect={vi.fn()} />
        </SidebarSection>
        <SidebarSection label="Places">
          <PinnedRow id="session-3" title="Three" mark={{ kind: 'empty' }} onSelect={vi.fn()} />
        </SidebarSection>
      </ShellRail>,
    );

    const scrolls = (name: string) =>
      screen.getByRole('group', { name }).querySelector('.overflow-y-auto');
    expect(scrolls('Sessions')?.querySelector('[data-shell-rail-item="session-1"]')).not.toBeNull();
    expect(scrolls('Pinned')?.querySelector('[data-shell-rail-item="session-2"]')).not.toBeNull();
    expect(scrolls('Places')).toBeNull();
    expect(
      screen.getByRole('group', { name: 'Sessions' }).getAttribute('data-sidebar-scroll'),
    ).toBe('fill');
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

  it('draws a count as a tone dot with the number beside it, never inside', () => {
    const { container } = render(
      <ShellRail label="Places" form="sidebar">
        <ShellRailItem
          id="board"
          icon={Inbox}
          label="Board"
          mark={{ kind: 'count', count: 3, tone: 'warning', name: '3 need you' }}
          onSelect={vi.fn()}
        />
      </ShellRail>,
    );

    const mark = container.querySelector('[data-count-badge]');
    expect(mark?.textContent).toBe('3');
    expect(mark?.firstElementChild?.textContent).toBe('');
  });

  it('draws a count of its own beside a row as a named button', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <ShellRail label="Places" form="sidebar">
        <RailCountButton
          id="repo-pull"
          icon={ArrowDownToLine}
          count={7}
          label="7 repositories behind"
          tooltip="7 repositories behind: ledger-core"
          tone="warning"
          isRunning
          isExpanded={false}
          onSelect={onSelect}
        />
      </ShellRail>,
    );

    const button = screen.getByRole('button', { name: '7 repositories behind' });
    expect(button.textContent).toBe('7');
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[data-count-chip="warning"] svg')).not.toBeNull();
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledOnce();
  });
});
