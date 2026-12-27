// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PAGE_MEASURE } from '../../frameGeometry';
import { PANE_RHYTHM } from '../../paneRhythm';
import { PaneActionsContext } from './paneActionsContext';
import { UnderTrailContext } from './underTrailContext';
import { PageHeader } from './PageHeader';
import { PaneShell } from '.';

afterEach(cleanup);

const headerOf = (title: string): HTMLElement => {
  const header = screen
    .getByRole('heading', { name: title })
    .closest<HTMLElement>('[data-page-header]');
  if (header === null) {
    throw new Error(`${title} has no page header`);
  }
  return header;
};

describe('PageHeader', () => {
  it('owns the 24px top inset, the 32px title row and the 32px under the title of every page', () => {
    render(<PageHeader page="board" title="Sessions" />);

    const header = headerOf('Sessions');
    expect(PANE_RHYTHM.headerInset).toBe('pt-inset');
    expect(PANE_RHYTHM.headerRow).toBe('h-8');
    expect(header.className.split(' ')).toContain('pt-inset');
    expect(header.className.split(' ')).toContain('pb-section');
    expect(header.getAttribute('data-page')).toBe('board');
    expect(header.querySelector('[data-slot="pane-title-row"]')?.className).toContain('h-8');
  });

  it('leaves 16px under the head of a tool page that asks for the section rhythm', () => {
    render(<PageHeader page="board" title="Calendar" rhythm="section" />);

    const header = headerOf('Calendar');
    expect(PANE_RHYTHM.below.section).toBe('pb-default');
    expect(header.className.split(' ')).toContain('pb-default');
    expect(header.className.split(' ')).not.toContain('pb-section');
    expect(header.getAttribute('data-rhythm')).toBe('section');
  });

  it('draws the guide slot last in the title row, after the actions', () => {
    render(
      <PageHeader
        page="board"
        title="Sessions"
        actions={<button type="button">New</button>}
        guide={<button type="button">Guide</button>}
      />,
    );

    const row = headerOf('Sessions').querySelector('[data-slot="pane-title-row"]');
    const labels = [...(row?.querySelectorAll('button') ?? [])].map((node) => node.textContent);
    expect(labels).toEqual(['New', 'Guide']);
  });

  it('draws the description under the title row and before the meta line', () => {
    render(
      <PaneShell page="impact" title="Impact" description="What got done." meta="30 days">
        <div />
      </PaneShell>,
    );

    const block = headerOf('Impact').querySelector('[data-slot="pane-title-block"]');
    const slots = [...(block?.children ?? [])].map((child) => child.getAttribute('data-slot'));
    expect(slots).toEqual(['pane-title-row', 'pane-description', 'pane-meta']);
    screen.getByText('What got done.');
  });

  it('puts the header on the measure of its page kind', () => {
    render(<PageHeader page="chat" title="New chat" />);

    const column = headerOf('New chat').closest('[data-page-column]');
    expect(column?.getAttribute('data-width')).toBe(PAGE_MEASURE.chat);
  });

  it('adds no top inset under a studio band', () => {
    render(
      <UnderTrailContext.Provider value>
        <PageHeader page="scripts" title="Scripts" />
      </UnderTrailContext.Provider>,
    );

    expect(headerOf('Scripts').className.split(' ')).not.toContain('pt-inset');
  });

  it('ends the title row with the Close the frame hands down', () => {
    render(
      <PaneActionsContext.Provider value={<button type="button">Close</button>}>
        <PageHeader page="storage" title="Storage" />
      </PaneActionsContext.Provider>,
    );

    const row = headerOf('Storage').querySelector('[data-slot="pane-title-row"]');
    expect(row?.contains(screen.getByRole('button', { name: 'Close' }))).toBe(true);
  });

  it('is the header PaneShell draws, on the measure of the page it names', () => {
    render(
      <PaneShell page="overview" title="Overview">
        <p>Body copy</p>
      </PaneShell>,
    );

    const header = headerOf('Overview');
    expect(header.getAttribute('data-page')).toBe('overview');
    expect(header.closest('[data-page-column]')?.getAttribute('data-width')).toBe(
      PAGE_MEASURE.overview,
    );
    const body = screen.getByText('Body copy');
    expect(body.closest('[data-page-column]')).not.toBeNull();
  });

  it('puts a badge beside the title and a tool row of at least 36 that wraps under it', () => {
    render(
      <PageHeader
        page="inbox"
        title="Tasks"
        badge={<span>12 open</span>}
        toolbar={<button type="button">Filter</button>}
      />,
    );

    const header = headerOf('Tasks');
    const row = header.querySelector('[data-slot="pane-title-row"]');
    const toolbar = header.querySelector('[data-slot="pane-toolbar"]');
    expect(row?.contains(screen.getByText('12 open'))).toBe(true);
    expect(toolbar?.className.split(' ')).toEqual(expect.arrayContaining(['min-h-9', 'flex-wrap']));
    expect(toolbar?.className.split(' ')).not.toContain('h-9');
    expect(toolbar?.contains(screen.getByRole('button', { name: 'Filter' }))).toBe(true);
    expect(header.querySelector('[data-slot="pane-meta"]')).toBeNull();
    expect(header.firstElementChild?.className.split(' ')).toContain('gap-0');
  });
});
