// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DockCellContext } from '../dockCellContext';
import { DockPanelHostContext, type DockPanelHost } from '../dockPanelHostContext';
import { DockDragContext } from '../dockDragContext';
import { DockTabsContext, type DockTabs } from '../dockTabsContext';
import { Plus } from '../icons';
import { useDockPanelMenuClaim } from '../useDockPanelMenuClaim';
import { DockPanelHead } from './DockPanelHead';
import { MenuList } from './ContextMenu/MenuList';
import { IconButton } from './IconButton';

afterEach(cleanup);

const tabsOf = (overrides: Partial<DockTabs> = {}): DockTabs => ({
  paneKey: 'terminal',
  options: [
    { value: 'terminal', label: 'Terminal' },
    { value: 'monitor', label: 'Monitor' },
  ],
  shown: 'terminal',
  onSelect: vi.fn(),
  takeFocus: vi.fn(() => false),
  claim: vi.fn(() => vi.fn()),
  ...overrides,
});

const hostOf = (overrides: Partial<DockPanelHost> = {}): DockPanelHost => ({
  bottomKeys: [],
  isYielded: false,
  isMaximized: false,
  onMove: vi.fn(),
  onMaximize: vi.fn(),
  onRestore: vi.fn(),
  ...overrides,
});

const ClaimingMenu = () => {
  const entries = useDockPanelMenuClaim();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="More on the panel" onClick={() => setIsOpen(true)} />
      {isOpen ? <MenuList label="More on the panel" entries={entries} onClose={vi.fn()} /> : null}
    </>
  );
};

const headIn = ({ host, cell = 'terminal' }: { host: DockPanelHost; cell?: string }) =>
  render(
    <DockPanelHostContext.Provider value={host}>
      <DockCellContext.Provider value={cell}>
        <DockPanelHead title="Terminal" onClose={vi.fn()} />
      </DockCellContext.Provider>
    </DockPanelHostContext.Provider>,
  );

const head = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('[data-dock-panel-head]');
  if (found === null) {
    throw new Error('the head is drawn');
  }
  return found;
};

describe('DockPanelHead', () => {
  it('draws the title, the actions and Close in one row with no grip icon', () => {
    const onClose = vi.fn();
    render(
      <DockPanelHead
        title="Ask"
        actions={<IconButton icon={Plus} label="New question" />}
        onClose={onClose}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Ask' })).toBeTruthy();
    expect(
      Array.from(head().querySelectorAll('button')).map((button) =>
        button.getAttribute('aria-label'),
      ),
    ).toEqual(['New question', 'Close']);
    expect(head().querySelector('[data-dock-grip]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('is a size container, so an action can cap its width by the panel instead of a fixed number', () => {
    render(<DockPanelHead title="Terminal" onClose={vi.fn()} />);

    expect(head().className.split(' ')).toContain('@container');
  });

  it('is no handle outside a dock cell', () => {
    render(<DockPanelHead title="Ask" onClose={vi.fn()} />);

    expect(head().hasAttribute('data-dock-drag-source')).toBe(false);
    expect(head().className).not.toContain('cursor-grab');
  });

  it('moves the whole cell from the empty area and never from a control', () => {
    const onStart = vi.fn();
    render(
      <DockDragContext.Provider value={{ onStart }}>
        <DockPanelHead title="Ask" onClose={vi.fn()} />
      </DockDragContext.Provider>,
    );

    expect(head().className).toContain('cursor-grab');
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Ask' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Close' }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('starts a single panel drag from a tab segment and a cell drag from the empty area', () => {
    const onStart = vi.fn();
    const onStartPanel = vi.fn();
    render(
      <DockDragContext.Provider value={{ onStart, onStartPanel }}>
        <DockTabsContext.Provider value={tabsOf()}>
          <DockPanelHead title="Terminal" onClose={vi.fn()} />
        </DockTabsContext.Provider>
      </DockDragContext.Provider>,
    );

    fireEvent.pointerDown(screen.getByRole('tab', { name: 'Monitor' }));
    expect(onStartPanel).toHaveBeenCalledTimes(1);
    expect(onStartPanel.mock.calls[0]?.[0]).toMatchObject({ key: 'monitor' });
    expect(onStart).not.toHaveBeenCalled();

    fireEvent.pointerDown(head());
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('takes the place of the cell tab strip and switches panels', () => {
    const tabs = tabsOf();
    render(
      <DockTabsContext.Provider value={tabs}>
        <DockPanelHead title="Terminal" onClose={vi.fn()} />
      </DockTabsContext.Provider>,
    );

    expect(screen.queryByRole('heading', { name: 'Terminal' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Monitor' }));
    expect(tabs.onSelect).toHaveBeenCalledWith({ key: 'monitor' });
    expect(tabs.claim).toHaveBeenCalledWith({ paneKey: 'terminal' });
  });

  const openMore = (): HTMLElement => {
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    return screen.getByRole('menu');
  };

  it('offers Move to the bottom and Maximize in one menu on a panel beside the page', () => {
    const host = hostOf();
    headIn({ host });

    expect(screen.queryByRole('button', { name: /^Move to|Maximize|Restore/ })).toBeNull();
    fireEvent.click(within(openMore()).getByRole('menuitem', { name: /Move to the bottom/ }));
    expect(host.onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'panel',
      target: { at: 'bottom', index: 0 },
      isKeyboard: true,
    });
    fireEvent.click(within(openMore()).getByRole('menuitem', { name: /Maximize/ }));
    expect(host.onMaximize).toHaveBeenCalledWith({ key: 'terminal' });
  });

  it('offers Move to the right on a panel under the page', () => {
    const host = hostOf({ bottomKeys: ['terminal'] });
    headIn({ host });

    fireEvent.click(within(openMore()).getByRole('menuitem', { name: /Move to the right/ }));
    expect(host.onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'panel',
      target: { at: 'page' },
      isKeyboard: true,
    });
  });

  it('hides Move to when the region under the page is full', () => {
    headIn({ host: hostOf({ bottomKeys: ['browser', 'ask'] }) });

    const menu = openMore();
    expect(within(menu).queryByRole('menuitem', { name: /^Move to/ })).toBeNull();
    within(menu).getByRole('menuitem', { name: /Maximize/ });
  });

  it('swaps Maximize for Restore and drops Move to while maximized', () => {
    const host = hostOf({ isYielded: true, isMaximized: true });
    headIn({ host });

    const menu = openMore();
    expect(within(menu).queryByRole('menuitem', { name: /^Move to/ })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: /Maximize/ })).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Restore/ }));
    expect(host.onRestore).toHaveBeenCalledTimes(1);
  });

  it('returns focus to the trigger when Escape or Tab closes the menu', () => {
    headIn({ host: hostOf() });

    const trigger = screen.getByRole('button', { name: 'More actions' });
    fireEvent.click(trigger);
    fireEvent.keyDown(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: /Maximize/ }),
      {
        key: 'Escape',
      },
    );
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.keyDown(
      within(screen.getByRole('menu')).getByRole('menuitem', { name: /Maximize/ }),
      {
        key: 'Tab',
      },
    );
    expect(document.activeElement).toBe(trigger);
  });

  it('draws no menu when the page gave up its room, with nothing to restore', () => {
    headIn({ host: hostOf({ isYielded: true }) });

    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });

  it('draws no placement menu outside a dock grid', () => {
    render(<DockPanelHead title="Ask" onClose={vi.fn()} />);

    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });

  it('hands the placement items to a menu of the panel and draws none of its own', () => {
    const host = hostOf();
    render(
      <DockPanelHostContext.Provider value={host}>
        <DockCellContext.Provider value="terminal">
          <DockPanelHead title="Terminal" menu={<ClaimingMenu />} onClose={vi.fn()} />
        </DockCellContext.Provider>
      </DockPanelHostContext.Provider>,
    );

    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More on the panel' }));
    const menu = screen.getByRole('menu');
    within(menu).getByRole('menuitem', { name: /Move to the bottom/ });
    within(menu).getByRole('menuitem', { name: /Maximize/ });
  });

  it('puts the title content in place of the title and says the slot is the head', () => {
    const onTitleSlot = vi.fn();
    render(
      <DockPanelHead
        title="Browser"
        titleContent={<nav aria-label="Tabs of Harborline" />}
        onTitleSlot={onTitleSlot}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole('navigation', { name: 'Tabs of Harborline' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Browser' })).toBeNull();
    expect(onTitleSlot).toHaveBeenLastCalledWith({ isInHead: true });
  });

  it('gives the title slot back to the title in a merged cell', () => {
    const onTitleSlot = vi.fn();
    render(
      <DockTabsContext.Provider value={tabsOf()}>
        <DockPanelHead
          title="Browser"
          titleContent={<nav aria-label="Tabs of Harborline" />}
          onTitleSlot={onTitleSlot}
          onClose={vi.fn()}
        />
      </DockTabsContext.Provider>,
    );

    expect(screen.queryByRole('navigation', { name: 'Tabs of Harborline' })).toBeNull();
    expect(onTitleSlot).toHaveBeenLastCalledWith({ isInHead: false });
  });
});
