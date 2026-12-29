// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { UnderTrailContext } from './underTrailContext';
import { PaneActionsContext } from './paneActionsContext';
import { PaneBannerContext } from './paneBannerContext';
import { PaneTabsContext } from './paneTabsContext';
import { PaneShell } from '.';

afterEach(cleanup);

const pageColumnOf = (node: HTMLElement) => node.closest('[data-page-column]');

describe('PaneShell', () => {
  it.each(['body', 'self'] as const)('fills a flex row parent with scroll %s', (scroll) => {
    const { container } = render(
      <div className="flex">
        <PaneShell title="Notifications" scroll={scroll}>
          <p>Body copy</p>
        </PaneShell>
      </div>,
    );

    const root = container.firstElementChild?.firstElementChild;
    expect(root?.className.split(' ')).toEqual(
      expect.arrayContaining(['min-w-0', 'flex-1', '@container']),
    );
  });

  it.each(['body', 'self'] as const)(
    'lights no hairline under the header at rest with scroll %s',
    (scroll) => {
      const { container } = render(
        <PaneShell title="Notifications" scroll={scroll}>
          <p>Body copy</p>
        </PaneShell>,
      );

      const edge = container.querySelector('[data-slot="scroll-edge"]');
      expect(container.querySelector('[data-scrolled="true"]')).toBeNull();
      expect(edge === null || edge.className.includes('opacity-0')).toBe(true);
    },
  );

  it('keeps the body header outside the scroller and lets the content fade under it', () => {
    render(
      <PaneShell title="Notifications" scroll="body">
        <p>Body copy</p>
      </PaneShell>,
    );

    const scroller = screen.getByText('Body copy').closest('.mask-fade-y') as HTMLElement;
    expect(scroller).not.toBeNull();
    expect(scroller.contains(screen.getByRole('heading', { name: 'Notifications' }))).toBe(false);
  });

  it('renders the title, meta, actions, and children', () => {
    render(
      <PaneShell title="Linear" meta={3} actions={<button type="button">Link issue</button>}>
        <p>Body copy</p>
      </PaneShell>,
    );

    const heading = screen.getByRole('heading', { name: 'Linear' });
    expect(heading.className).toContain('text-title');
    expect(screen.getByText('3')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Link issue' })).toBeDefined();
    expect(screen.getByText('Body copy')).toBeDefined();
  });

  it('puts the header and the body each on a page column', () => {
    render(
      <PaneShell title="Workflows">
        <p>Body copy</p>
      </PaneShell>,
    );

    const column = pageColumnOf(screen.getByRole('heading', { name: 'Workflows' }));
    expect(column).not.toBeNull();
    expect(pageColumnOf(screen.getByText('Body copy'))).not.toBeNull();
  });

  it('sits the title right under the trail band, with no crumb row of its own', () => {
    const { container } = render(
      <UnderTrailContext.Provider value>
        <PaneShell title="Workflows">
          <p>Body copy</p>
        </PaneShell>
      </UnderTrailContext.Provider>,
    );

    const header = container.querySelector('[data-slot="pane-header"]') as HTMLElement;
    expect(header.className).not.toContain('pt-default');
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('leaves 8 between a pinned lead and the edge of the head it sits under', () => {
    render(
      <UnderTrailContext.Provider value>
        <PaneShell title="Release checks" lead={<p>Push failed</p>}>
          <p>Body copy</p>
        </PaneShell>
      </UnderTrailContext.Provider>,
    );

    expect(pageColumnOf(screen.getByText('Push failed'))?.className.split(' ')).toContain(
      'pb-tight',
    );
  });

  it('keeps its own top inset outside a session trail band', () => {
    const { container } = render(
      <PaneShell title="Workflows">
        <p>Body copy</p>
      </PaneShell>,
    );

    const header = container.querySelector('[data-slot="pane-header"]') as HTMLElement;
    expect(header.className).toContain('pt-inset');
  });

  it('adds the actions a parent hands down next to its own, once', () => {
    render(
      <PaneActionsContext.Provider value={<button type="button">Unlink</button>}>
        <PaneShell title="Outer" actions={<button type="button">Open</button>}>
          <PaneShell title="Inner">
            <p>Body copy</p>
          </PaneShell>
        </PaneShell>
      </PaneActionsContext.Provider>,
    );

    expect(screen.getAllByRole('button', { name: 'Unlink' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Open' })).toBeDefined();
  });

  it('animates the body on mount', () => {
    render(
      <PaneShell title="Workflows">
        <p>Body copy</p>
      </PaneShell>,
    );

    const body = screen.getByText('Body copy').parentElement as HTMLElement;
    expect(body.className).toContain('animate-');
  });

  it('draws the title in a fixed 32px row that never wraps, with the actions at its right', () => {
    const { container } = render(
      <PaneShell
        title="A very long page title that would otherwise push the actions onto a second line"
        actions={<button type="button">Open</button>}
      >
        <p>Body copy</p>
      </PaneShell>,
    );

    const row = container.querySelector('[data-slot="pane-title-row"]') as HTMLElement;
    const classes = row.className.split(' ');
    expect(classes).toEqual(expect.arrayContaining(['h-8', 'items-center']));
    expect(classes).not.toContain('flex-wrap');
    expect(classes).not.toContain('min-h-8');
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.className.split(' ')).toEqual(expect.arrayContaining(['truncate', 'min-w-0']));
    const open = screen.getByRole('button', { name: 'Open' });
    expect(row.contains(open)).toBe(true);
    expect((open.parentElement as HTMLElement).className).toContain('shrink-0');
  });

  it('lets the actions slot take the free space, so its left edge stays put when an action goes away', () => {
    const { container } = render(
      <PaneShell title="hl/fix-duplicate-credit" actions={<button type="button">Push</button>}>
        <p>Body copy</p>
      </PaneShell>,
    );

    const heading = screen.getByRole('heading', { level: 1 });
    const slot = screen.getByRole('button', { name: 'Push' }).parentElement;
    expect(container.querySelector('[data-slot="pane-title-row"]')?.contains(slot)).toBe(true);
    expect(slot?.className.split(' ')).toEqual(
      expect.arrayContaining(['grow', 'basis-0', 'shrink-0', 'min-w-max', 'justify-end']),
    );
    expect(heading.className.split(' ')).not.toContain('flex-1');
  });

  it('keeps the title as the first thing in the row, with no glyph before it', () => {
    const { container } = render(
      <PaneShell title="Linear">
        <p>Body copy</p>
      </PaneShell>,
    );

    const row = container.querySelector('[data-slot="pane-title-row"]') as HTMLElement;
    expect(row.firstElementChild).toBe(screen.getByRole('heading', { name: 'Linear' }));
    expect(row.querySelector('svg')).toBeNull();
  });

  it('puts the meta on one muted line under the title row', () => {
    const { container } = render(
      <PaneShell title="Scripts" meta="3 scripts">
        <p>Body copy</p>
      </PaneShell>,
    );

    const row = container.querySelector('[data-slot="pane-title-row"]') as HTMLElement;
    const meta = container.querySelector('[data-slot="pane-meta"]') as HTMLElement;
    expect(meta.textContent).toBe('3 scripts');
    expect(row.contains(meta)).toBe(false);
    expect(row.compareDocumentPosition(meta) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(meta.className).toContain('truncate');
    expect(meta.className).toContain('min-h-4');
    expect(meta.className.split(' ')).not.toContain('h-4');
  });

  it('renders a banner handed down by the page as the first body block, once', () => {
    render(
      <PaneBannerContext.Provider value={<p>Your work is in the project folder.</p>}>
        <PaneShell title="Overview">
          <PaneShell title="Nested">
            <p>Body copy</p>
          </PaneShell>
        </PaneShell>
      </PaneBannerContext.Provider>,
    );

    const banner = screen.getByText('Your work is in the project folder.');
    const heading = screen.getByRole('heading', { name: 'Overview' });
    expect(screen.getAllByText('Your work is in the project folder.')).toHaveLength(1);
    expect(pageColumnOf(banner)).toBe(pageColumnOf(heading));
    expect(heading.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      banner.compareDocumentPosition(screen.getByText('Body copy')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('draws no banner block when the page hands none down', () => {
    const { container } = render(
      <PaneBannerContext.Provider value={null}>
        <PaneShell title="Overview">
          <p>Body copy</p>
        </PaneShell>
      </PaneBannerContext.Provider>,
    );

    expect(container.querySelector('[data-slot="pane-banner"]')).toBeNull();
  });

  it('pins a lead above the header and a fill slot that takes the rest of a self-scrolling pane', () => {
    const { container } = render(
      <PaneShell title="Agent" scroll="self" lead={<p>Stopped notice</p>}>
        <p>Chat body</p>
      </PaneShell>,
    );

    const lead = container.querySelector('[data-slot="pane-lead"]') as HTMLElement;
    const pinned = container.querySelector('[data-slot="reveal-pinned"]') as HTMLElement;
    const fill = container.querySelector('[data-slot="pane-fill"]') as HTMLElement;
    const header = container.querySelector('[data-slot="reveal-header"]');
    const body = container.querySelector('[data-slot="reveal-body"]');
    const overlay = container.querySelector('[data-slot="reveal-overlay"]');
    expect(lead.contains(screen.getByText('Stopped notice'))).toBe(true);
    expect(fill.contains(screen.getByText('Chat body'))).toBe(true);
    expect(pinned.contains(lead)).toBe(true);
    expect(overlay?.contains(pinned)).toBe(true);
    expect(header?.contains(lead)).toBe(false);
    expect(body?.contains(lead)).toBe(false);
    expect(body?.contains(fill)).toBe(true);
    expect(lead.compareDocumentPosition(fill) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(fill.className.split(' ')).toEqual(
      expect.arrayContaining(['min-h-0', 'min-w-0', 'flex-1', 'flex-col']),
    );
  });

  it('wraps the children of a self-scrolling pane in the fill slot with no lead', () => {
    const { container } = render(
      <PaneShell title="Agent" scroll="self">
        <p>Chat body</p>
      </PaneShell>,
    );

    expect(container.querySelector('[data-slot="pane-lead"]')).toBeNull();
    const fill = container.querySelector('[data-slot="pane-fill"]') as HTMLElement;
    expect(fill.contains(screen.getByText('Chat body'))).toBe(true);
  });

  it('hides the lead block when what it holds renders nothing', () => {
    const Nothing = () => null;
    const { container } = render(
      <PaneShell title="Agent" scroll="self" lead={<Nothing />}>
        <p>Chat body</p>
      </PaneShell>,
    );

    const lead = container.querySelector('[data-slot="pane-lead"]');
    const pinned = container.querySelector('[data-slot="reveal-pinned"]');
    expect(lead?.className.split(' ')).toContain('empty:hidden');
    expect(lead?.childElementCount).toBe(0);
    expect(pinned?.className).toContain('has-[[data-slot=pane-lead]:empty]:hidden');
  });
});

describe('PaneShell inherited tabs', () => {
  it('draws the tabs of its page under the title and hands none to the content', () => {
    render(
      <PaneTabsContext.Provider value={<nav aria-label="Session pages" />}>
        <PaneShell title="Overview">
          <PaneShell title="Nested">
            <p>Body copy</p>
          </PaneShell>
        </PaneShell>
      </PaneTabsContext.Provider>,
    );

    expect(screen.getAllByRole('navigation', { name: 'Session pages' })).toHaveLength(1);
  });

  it('prefers the tabs it is given over the inherited ones', () => {
    render(
      <PaneTabsContext.Provider value={<nav aria-label="Session pages" />}>
        <PaneShell title="Branch" tabs={<nav aria-label="Branch pages" />}>
          <p>Body copy</p>
        </PaneShell>
      </PaneTabsContext.Provider>,
    );

    expect(screen.queryByRole('navigation', { name: 'Session pages' })).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Branch pages' })).toBeTruthy();
  });
});

describe('PaneShell content swap', () => {
  it('fades the body in when its tab changes and enters normally the first time', () => {
    const { container, rerender } = render(
      <PaneShell title="Accounts" contentKey="providers">
        <p>Claude</p>
      </PaneShell>,
    );
    const first = container.querySelector('[data-slot="pane-body"]');
    expect(first?.className).not.toContain('animate-fade-in');

    rerender(
      <PaneShell title="Accounts" contentKey="calendar">
        <p>Cascadia calendar</p>
      </PaneShell>,
    );
    const swapped = container.querySelector('[data-slot="pane-body"]');
    expect(swapped?.className).toContain('motion-safe:animate-fade-in');
    expect(container.querySelector('[data-slot="pane-title-row"]')).not.toBeNull();
  });
});
